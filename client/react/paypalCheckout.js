const PENDING_PAYMENT_KEY = 'dcvaultPendingPayment'
const OLD_PENDING_KEY = 'dcvaultPendingRegistration'

const CHARGED_MESSAGE = 'PayPal received your payment, and it is not saved yet. Do not pay again. Reopen this page in a moment, or email it@dcvault.com.'

const SDK_COMPONENTS = ['paypal-payments', 'venmo-payments', 'paypal-guest-payments', 'applepay-payments']

let sdkPromise = null
let sdkInstancePromise = null
let renderGeneration = 0

function readPendingPayment () {
  try {
    const raw = window.localStorage.getItem(PENDING_PAYMENT_KEY) || window.localStorage.getItem(OLD_PENDING_KEY)
    return raw ? JSON.parse(raw) : null
  } catch (e) {
    return null
  }
}

function writePendingPayment (value) {
  try {
    window.localStorage.setItem(PENDING_PAYMENT_KEY, JSON.stringify(value))
    window.localStorage.removeItem(OLD_PENDING_KEY)
  } catch (e) {}
}

function clearPendingPayment () {
  try {
    window.localStorage.removeItem(PENDING_PAYMENT_KEY)
    window.localStorage.removeItem(OLD_PENDING_KEY)
  } catch (e) {}
}

function postPayment (url, body) {
  return fetch(url, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive: true
  }).then((res) => {
    return res.text().then((text) => {
      let data = null
      try {
        data = text ? JSON.parse(text) : null
      } catch (e) {}
      return { ok: res.ok, status: res.status, data: data }
    })
  })
}

function paypalClientId () {
  const config = window.configVariables || {}
  if (config.PAYPAL_MODE === 'sandbox') {
    return config.PAYPAL_SANDBOX_ID
  }
  return config.PAYPAL_CLIENT_ID
}

function sdkScriptUrl () {
  const config = window.configVariables || {}
  if (config.PAYPAL_MODE === 'sandbox') {
    return 'https://www.sandbox.paypal.com/web-sdk/v6/core'
  }
  return 'https://www.paypal.com/web-sdk/v6/core'
}

function loadPaypalSdk () {
  if (window.paypal && window.paypal.createInstance) {
    return Promise.resolve(window.paypal)
  }
  if (sdkPromise) {
    return sdkPromise
  }
  const clientId = paypalClientId()
  if (!clientId) {
    return Promise.reject(new Error('PayPal is not configured.'))
  }
  sdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = sdkScriptUrl()
    script.async = true
    script.onload = () => resolve(window.paypal)
    script.onerror = () => {
      sdkPromise = null
      reject(new Error('PayPal could not load.'))
    }
    document.head.appendChild(script)
  })
  return sdkPromise
}

function getSdkInstance () {
  if (sdkInstancePromise) {
    return sdkInstancePromise
  }
  sdkInstancePromise = loadPaypalSdk().then((paypal) => {
    if (!paypal || !paypal.createInstance) {
      throw new Error('PayPal could not load.')
    }
    return paypal.createInstance({
      clientId: paypalClientId(),
      components: SDK_COMPONENTS,
      pageType: 'checkout'
    })
  }).catch((error) => {
    sdkInstancePromise = null
    throw error
  })
  return sdkInstancePromise
}

function retryPendingPayment (flows) {
  const pending = readPendingPayment()
  if (!pending || pending.kind !== 'capture' || !pending.orderID) {
    if (pending && pending.kind !== 'capture') {
      clearPendingPayment()
    }
    return Promise.resolve(null)
  }
  if (flows && flows.indexOf(pending.flow) === -1) {
    return Promise.resolve(null)
  }
  return postPayment('/payments/paypal/capture-order', {
    token: window.localStorage.getItem('token'),
    orderID: pending.orderID,
    flow: pending.flow
  }).then((result) => {
    if (result.data && result.data.ok) {
      clearPendingPayment()
    }
    return { pending: pending, data: result.data }
  }).catch(() => {
    return { pending: pending, data: { ok: false, charged: true } }
  })
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    const pending = readPendingPayment()
    if (!pending || pending.kind !== 'capture' || !pending.orderID) {
      return
    }
    postPayment('/payments/paypal/capture-order', {
      token: window.localStorage.getItem('token'),
      orderID: pending.orderID,
      flow: pending.flow
    })
  })
}

function createOrder (options) {
  const body = Object.assign({
    token: window.localStorage.getItem('token'),
    flow: options.flow,
    amount: Number(options.amount).toFixed(2)
  }, options.fields || {})
  return postPayment('/payments/paypal/create-order', body).then((result) => {
    if (!result.data || !result.data.orderID) {
      const message = (result.data && result.data.message) || 'Could not start payment.'
      if (options.onError) {
        options.onError(message, false)
      }
      throw new Error(message)
    }
    return { orderId: result.data.orderID }
  })
}

function captureApproved (orderId, options) {
  writePendingPayment({ kind: 'capture', orderID: orderId, flow: options.flow })
  return postPayment('/payments/paypal/capture-order', {
    token: window.localStorage.getItem('token'),
    orderID: orderId,
    flow: options.flow
  }).then((result) => {
    if (!result.data || !result.data.ok) {
      const charged = result.data && result.data.charged
      const message = charged
        ? CHARGED_MESSAGE
        : ((result.data && result.data.message) || 'There was an error storing your payment information.')
      if (!charged) {
        clearPendingPayment()
      }
      if (options.onError) {
        options.onError(message, charged)
      }
      throw new Error(message)
    }
    clearPendingPayment()
    if (options.onPaid) {
      options.onPaid({
        orderID: orderId,
        emailSent: !!result.data.emailSent,
        saved: true
      })
    }
  }).catch((error) => {
    if (readPendingPayment() && options.onError) {
      options.onError(CHARGED_MESSAGE, true)
    }
    throw error
  })
}

function sessionHandlers (options) {
  return {
    onApprove: (data) => captureApproved(data.orderId, options),
    onCancel: () => {},
    onError: (error) => {
      if (readPendingPayment()) {
        return
      }
      if (options.onError) {
        options.onError((error && error.message) || 'PayPal could not complete the payment.', false)
      }
    }
  }
}

function styleButton (button) {
  button.style.display = 'block'
  button.style.width = '100%'
  button.style.maxWidth = '350px'
  button.style.margin = '8px auto'
}

// Babel rewrites Promise to its polyfill. PayPal checks `instanceof Promise`
// against the browser Promise, rejects the polyfill, and closes the window.
// This name must not be sdkPromise: that binding is the script loader.
function browserPromise (thenable) {
  return window.Promise.resolve(thenable)
}

function keepButtonFromSubmitting (button) {
  const inner = button.shadowRoot && button.shadowRoot.querySelector('button')
  if (inner) {
    inner.type = 'button'
  }
}

function startOnClick (button, session, options) {
  // The inner control is type=submit until PayPal finishes drawing it.
  // A submit click inside the registration form navigates the page and
  // PayPal treats that as the buyer leaving, so it closes the window.
  button.addEventListener('pointerdown', () => {
    keepButtonFromSubmitting(button)
  }, true)
  button.addEventListener('click', (event) => {
    // The PayPal button emits its own click in addition to the real one.
    // Starting twice opens the window and immediately closes it.
    // The extra click is synchronous, so the lock only has to last this turn.
    if (button.getAttribute('data-checkout-open') === 'yes') {
      event.preventDefault()
      return
    }
    event.preventDefault()
    keepButtonFromSubmitting(button)
    button.setAttribute('data-checkout-open', 'yes')
    window.setTimeout(() => {
      button.removeAttribute('data-checkout-open')
    }, 0)
    const startOptions = { presentationMode: 'auto' }
    if (button.tagName === 'PAYPAL-BASIC-CARD-BUTTON') {
      startOptions.targetElement = button
    }
    try {
      session.start(startOptions, browserPromise(createOrder(options))).catch((error) => {
        if (options.onError) {
          options.onError((error && error.message) || 'PayPal could not open.')
        }
      })
    } catch (error) {
      button.removeAttribute('data-checkout-open')
      if (options.onError) {
        options.onError((error && error.message) || 'PayPal could not open.')
      }
    }
  })
}

function refreshCardLabel (button) {
  // The words come from a locale file that can arrive after the button is drawn.
  // Until then the label is a blank space and only the card icon shows.
  let tries = 0
  const refresh = () => {
    tries += 1
    if (typeof button.requestUpdate === 'function') {
      button.requestUpdate()
    }
    keepButtonFromSubmitting(button)
    const label = button.shadowRoot && button.shadowRoot.querySelector('svg.label')
    const words = label ? label.textContent.replace(/\s/g, '') : ''
    if (!words && tries < 20) {
      window.setTimeout(refresh, 150)
    }
  }
  window.setTimeout(refresh, 0)
}

function addPayPalButton (node, sdk, options) {
  return Promise.resolve(sdk.createPayPalOneTimePaymentSession(sessionHandlers(options))).then((session) => {
    const button = document.createElement('paypal-button')
    button.setAttribute('type', 'pay')
    button.setAttribute('class', 'paypal-gold')
    styleButton(button)
    startOnClick(button, session, options)
    node.appendChild(button)
    keepButtonFromSubmitting(button)
  })
}

function addVenmoButton (node, sdk, options) {
  return Promise.resolve(sdk.createVenmoOneTimePaymentSession(sessionHandlers(options))).then((session) => {
    const button = document.createElement('venmo-button')
    button.setAttribute('type', 'pay')
    button.setAttribute('class', 'venmo-blue')
    styleButton(button)
    startOnClick(button, session, options)
    node.appendChild(button)
    keepButtonFromSubmitting(button)
  })
}

function addCardButton (node, sdk, options) {
  const handlers = sessionHandlers(options)
  handlers.onComplete = () => {}
  return Promise.resolve(sdk.createPayPalGuestOneTimePaymentSession(handlers)).then((session) => {
    const container = document.createElement('paypal-basic-card-container')
    const button = document.createElement('paypal-basic-card-button')
    styleButton(container)
    startOnClick(button, session, options)
    node.appendChild(container)
    container.appendChild(button)
    keepButtonFromSubmitting(button)
    refreshCardLabel(button)
  })
}

function addApplePayButton (node, sdk, amountText, options) {
  if (!window.ApplePaySession || !window.ApplePaySession.canMakePayments || !window.ApplePaySession.canMakePayments()) {
    return Promise.resolve()
  }
  return Promise.resolve(sdk.createApplePayOneTimePaymentSession()).then((appleSession) => {
    return appleSession.config().then((config) => {
      const button = document.createElement('apple-pay-button')
      button.setAttribute('buttonstyle', 'black')
      button.setAttribute('type', 'buy')
      button.setAttribute('locale', 'en')
      styleButton(button)
      button.addEventListener('click', () => {
        let nativeSession
        try {
          nativeSession = new window.ApplePaySession(4, {
            countryCode: 'US',
            currencyCode: 'USD',
            merchantCapabilities: config.merchantCapabilities,
            supportedNetworks: config.supportedNetworks,
            requiredBillingContactFields: ['name', 'postalAddress'],
            requiredShippingContactFields: [],
            total: { label: 'DC Vault', amount: amountText, type: 'final' }
          })
        } catch (error) {
          if (options.onError) {
            options.onError('Apple Pay could not start.')
          }
          return
        }
        nativeSession.onvalidatemerchant = (event) => {
          appleSession.validateMerchant({ validationUrl: event.validationURL }).then((payload) => {
            nativeSession.completeMerchantValidation(payload.merchantSession)
          }).catch(() => {
            nativeSession.abort()
          })
        }
        nativeSession.onpaymentauthorized = (event) => {
          createOrder(options).then((order) => {
            return appleSession.confirmOrder({
              orderId: order.orderId,
              token: event.payment.token,
              billingContact: event.payment.billingContact,
              shippingContact: event.payment.shippingContact
            }).then(() => captureApproved(order.orderId, options))
          }).then(() => {
            nativeSession.completePayment({ status: window.ApplePaySession.STATUS_SUCCESS })
          }).catch(() => {
            nativeSession.completePayment({ status: window.ApplePaySession.STATUS_FAILURE })
          })
        }
        nativeSession.begin()
      })
      node.appendChild(button)
    })
  }).catch(() => {})
}

function renderPaypalButton (options) {
  const generation = ++renderGeneration
  const container = options.container
  const amount = Number(options.amount)
  const node = typeof container === 'string' ? document.querySelector(container) : container
  if (!node || !Number.isFinite(amount)) {
    return
  }
  node.innerHTML = ''
  const amountText = amount.toFixed(2)
  getSdkInstance().then((sdk) => {
    if (generation !== renderGeneration) {
      return null
    }
    return sdk.findEligibleMethods({ currencyCode: 'USD', amount: amountText }).then((methods) => {
      if (generation !== renderGeneration) {
        return null
      }
      node.innerHTML = ''
      const buttons = []
      if (methods.isEligible('paypal')) {
        buttons.push(addPayPalButton(node, sdk, options))
      }
      if (methods.isEligible('venmo')) {
        buttons.push(addVenmoButton(node, sdk, options))
      }
      if (methods.isEligible('card')) {
        buttons.push(addCardButton(node, sdk, options))
      }
      if (methods.isEligible('applepay')) {
        buttons.push(addApplePayButton(node, sdk, amountText, options))
      }
      if (!buttons.length) {
        throw new Error('PayPal is not available for this payment.')
      }
      return Promise.all(buttons.map((pending) => pending.then(() => true).catch(() => false))).then((shown) => {
        if (shown.indexOf(true) === -1) {
          throw new Error('PayPal could not load.')
        }
      })
    })
  }).catch((error) => {
    if (generation !== renderGeneration) {
      return
    }
    if (options.onError) {
      options.onError(error.message || 'PayPal could not load.')
    }
  })
}

export {
  readPendingPayment,
  clearPendingPayment,
  retryPendingPayment,
  renderPaypalButton
}
