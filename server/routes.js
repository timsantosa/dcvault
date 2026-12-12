'use strict'

const path = require('path')
const jwt = require('jwt-simple')
const express = require('express')
const bcrypt = require('bcrypt-nodejs')
const helpers = require('./lib/helpers')
const {
  visibleClassPackages,
  inviteOnlyPackages,
  applyPurchaseMembershipLabels,
} = require('./lib/registrationCatalog')
const { loadCatalogState, saveRegistrationPurchase } = require('./lib/saveRegistrationPurchase')
const { saveEventPurchase } = require('./lib/saveEventPurchase')
const { savePoleRental } = require('./lib/savePoleRental')
const { validPaypalId } = require('./lib/registrationCheckout')
const { warnIfPaypalNotConfigured } = require('./lib/paypalApi')
const { startCheckout, finishCheckout } = require('./lib/paymentCheckout')
const config = require('./config/config')
const bodyParser = require('body-parser')
const morgan = require('morgan')
const addMobileAppRoutes = require('./mobileAppRoutes');

async function userFromToken(db, token) {
  if (!token) {
    return null;
  }
  let decoded;
  try {
    decoded = jwt.decode(token, config.auth.secret);
  } catch (error) {
    return null;
  }
  if (!decoded || decoded.id == null) {
    return null;
  }
  return db.tables.Users.findOne({ where: { id: decoded.id, email: decoded.email } });
}

module.exports = (app, db) => {
  // The training registration flow is the landing page (account.dcvault.com/).
  // The marketing site now lives at dcvault.com, so the old client/index.html
  // homepage is no longer served at the root. Registered before express.static
  // so it takes precedence over client/index.html.
  const registerPage = path.join(__dirname, '../client/register/index.html')
  app.get('/', (req, res) => res.sendFile(registerPage))
  // Old /register links (emails, legacy pages, bookmarks) -> canonical root.
  // /register/info and other subpaths are still served statically.
  app.get(['/register', '/register/'], (req, res) => {
    const qsIndex = req.originalUrl.indexOf('?')
    res.redirect(301, '/' + (qsIndex === -1 ? '' : req.originalUrl.slice(qsIndex)))
  })

  // My Account page moved from /account to /home (client/home/index.html).
  app.get(['/account', '/account/'], (req, res) => {
    const qsIndex = req.originalUrl.indexOf('?')
    res.redirect(301, '/home/' + (qsIndex === -1 ? '' : req.originalUrl.slice(qsIndex)))
  })

  // External Middleware
  app.use(express.static(path.join(__dirname, '../client')))
  app.use(bodyParser.json())
  app.use(bodyParser.urlencoded({ extended: true }))
  app.use(morgan('combined'))

  // Misc endpoints

  app.post('/contact', (req, res) => {
    let to = req.body.to
    let from = req.body.from
    let text = req.body.text
    let subject = req.body.subject
    let name = req.body.name

    if (!to || !from || !text || !subject || !name) {
      res.status(400).send({ok: false, message: 'incomplete request'})
    } else {
      helpers.sendWithReplyTo(name, from, to, subject, text).then(() => {
        res.send({ok: true, message: 'email sent successfully'})
      }, (err) => {
        res.status(500).send({ok: false, message: 'server error', err})
      })
    }
  })

  // Pole Endpoints

  app.post('/poles/list', async (req, res) => {
    try {
      if (!req.body.token) {
        return res.status(400).send({ok: false, message: 'bad request'})
      }

      const tokenDecoded = helpers.decodeUser(req.body.token)
      const user = await db.tables.Users.findOne({where: {id: tokenDecoded.id}})
      
      if (!user || !user.isAdmin) {
        return res.status(300).send({ok: false, message: 'unauthorized'})
      }

      const poles = await db.tables.Poles.findAll()
      res.send({ok: true, message: 'pole list request accepted', poles})

    } catch (error) {
      console.error('Error in /poles/list:', error)
      res.status(500).send({ok: false, message: 'Internal server error'})
    }
  })

  app.post('/poles/add', async (req, res) => {
    try {
      if (!req.body.token || !req.body.newPole) {
        return res.status(400).send({ok: false, message: 'bad request'})
      }

      let newPole = null
      try {
        newPole = JSON.parse(req.body.newPole)
      } catch (e) {}

      const tokenDecoded = helpers.decodeUser(req.body.token)
      const user = await db.tables.Users.findOne({where: {id: tokenDecoded.id}})

      if (!user || !user.isAdmin) {
        return res.status(300).send({ok: false, message: 'unauthorized'})
      }
      
      if (!newPole) {
        return res.status(400).send({ok: false, message: 'bad JSON in newPole'})
      }

      const createdPole = await db.tables.Poles.create(newPole)
      console.log(createdPole)
      res.send({ok: true, message: 'pole record added successfully', newPole: createdPole})

    } catch (error) {
      console.error('Error in /poles/add:', error)
      res.status(500).send({ok: false, message: 'Internal server error'})
    }
  })

  app.post('/poles/delete', async (req, res) => {
    try {
      if (!req.body.token || !req.body.poleId) {
        return res.status(400).send({ok: false, message: 'bad request'})
      }

      const tokenDecoded = helpers.decodeUser(req.body.token)
      const user = await db.tables.Users.findOne({where: {id: tokenDecoded.id}})

      if (!user || !user.isAdmin) {
        return res.status(300).send({ok: false, message: 'unauthorized'})
      }

      const oldPole = await db.tables.Poles.destroy({where: {id: req.body.poleId}})
      res.send({ok: true, message: 'pole record deleted successfully', oldPole})

    } catch (error) {
      console.error('Error in /poles/delete:', error)
      res.status(500).send({ok: false, message: 'Internal server error'})
    }
  })

  app.post('/poles/update', async (req, res) => {
    try {
      if (!req.body.token || !req.body.updatedPole) {
        return res.status(400).send({ok: false, message: 'bad request'})
      }

      let updatedPole = null
      try {
        updatedPole = JSON.parse(req.body.updatedPole)
      } catch (e) {}

      const tokenDecoded = helpers.decodeUser(req.body.token)
      const user = await db.tables.Users.findOne({where: {id: tokenDecoded.id}})

      if (!user.isAdmin) {
        return res.status(300).send({ok: false, message: 'unauthorized'})
      }

      if (!updatedPole) {
        return res.status(400).send({ok: false, message: 'bad request'})
      }

      const foundPole = await db.tables.Poles.findOne({where: {id: updatedPole.id}})
      if (!foundPole) {
        return res.status(400).send({ok: false, message: 'pole not found'})
      }

      const result = await foundPole.update(updatedPole)
      res.send({ok: true, message: 'pole record updated successfully', updatedPole: result})

    } catch (error) {
      console.error('Error in /poles/update:', error)
      res.status(500).send({ok: false, message: 'Internal server error'})
    }
  })

  // Rental Endpoints

  app.post('/rentals/list', (req, res) => {
    if (!req.body.token) {
      res.status(400).send({ok: false, message: 'bad request'})
    } else {
      let tokenDecoded = helpers.decodeUser(req.body.token)
      db.tables.Users.findOne({where: {id: tokenDecoded.id}}).then(user => {
        if (!user || !user.isAdmin) {
          res.status(300).send({ok: false, message: 'unauthorized'})
        } else {
          db.tables.Rentals.findAll().then(rentals => {
            res.send({ok: true, message: 'rental list request accepted', rentals})
          })
        }
      })
    }
  })

  app.post('/rentals/request', (req, res) => {
    if (!req.body.token || !req.body.athleteId || !req.body.period || (req.body.period == 'quarterly' && !req.body.quarter)) {
      res.status(400).send({ok: false, message: 'bad request'})
    } else {
      let tokenDecoded = helpers.decodeUser(req.body.token)
      db.tables.Users.findOne({where: {id: tokenDecoded.id}}).then(user => {
        if (!user) {
          res.status(400).send({ok: false, message: 'bad user token'})
        } else {
          db.tables.Athletes.findOne({where: {id: req.body.athleteId}}).then(athlete => {
            if (!athlete || (!user.isAdmin && athlete.userId !== user.id)) {
              res.status(400).send({ok: false, message: 'athlete not found'})
            } else {
              savePoleRental(db, {
                athleteId: athlete.id,
                period: req.body.period,
                quarter: req.body.quarter,
              }).then((saved) => {
                if (!saved.ok) {
                  res.status(saved.status || 400).send({ ok: false, message: saved.message })
                  return
                }
                res.send({ ok: true, message: 'rental request created', rental: { id: saved.purchaseId } })
              }).catch(() => {
                res.status(500).send({ ok: false, message: 'db error' })
              })
            }
          })
        }
      })
    }
  })

  app.post('/rentals/fulfill', (req, res) => {
    if (!req.body.token || !req.body.rentalId || !req.body.poleId) {
      res.status(400).send({ok: false, message: 'bad request'})
    } else {
      let tokenDecoded = helpers.decodeUser(req.body.token)
      db.tables.Users.findOne({where: {id: tokenDecoded.id}}).then(user => {
        if (!user || !user.isAdmin) {
          res.status(300).send({ok: false, message: 'unauthorized'})
        } else {
          let rental, pole
          let p1 = db.tables.Poles.findOne({where: {id: req.body.poleId}}).then(foundPole => {
            pole = foundPole
          })
          let p2 = db.tables.Rentals.findOne({where: {id: req.body.rentalId}}).then(foundRental => { rental = foundRental })
          Promise.all([p1, p2]).then(() => {
            if (!rental || !pole) {
              res.status(400).send({ok: false, message: 'record not found'})
            } else {
              rental.update({poleId: pole.id}).then(updatedRental => {
                pole.update({rented: true}).then((updatedPole) => {
                  res.send({ok: true, message: 'rental updated', updatedRental, updatedPole})
                })
              })
            }
          })
        }
      })
    }
  })

  app.post('/rentals/end', (req, res) => {
    if (!req.body.token || !req.body.rentalId) {
      res.status(400).send({ok: false, message: 'bad request'})
    } else {
      let tokenDecoded = helpers.decodeUser(req.body.token)
      db.tables.Users.findOne({where: {id: tokenDecoded.id}}).then(user => {
        if (!user || !user.isAdmin) {
          res.status(300).send({ok: false, message: 'unauthorized'})
        } else {
          db.tables.Rentals.findOne({where: {id: req.body.rentalId}}).then(rental => {
            rental.getPole().then(pole => {
              if (!rental) {
                res.status(400).send({ok: false, message: 'record not found'})
              } else if (!pole) {
                rental.destroy().then(numDestroyed => {
                  res.send({ok: true, message: 'rental ended', updatedPole: null})
                })
              } else {
                rental.destroy().then(numDestroyed => {
                  pole.update({rented: false}).then((updatedPole) => {
                    res.send({ok: true, message: 'rental ended', updatedPole})
                  })
                })
              }
            })
          })
        }
      })
    }
  })

  app.post('/rentals/update', (req, res) => {
    if (!req.body.token || !req.body.updatedRental) {
      res.status(400).send({ok: false, message: 'bad request'})
    } else {
      let tokenDecoded = helpers.decodeUser(req.body.token)
      db.tables.Users.findOne({where: {id: tokenDecoded.id}}).then(user => {
        let updatedRental = null
        try {
          updatedRental = JSON.parse(req.body.updatedRental)
        } catch (e) {}
        if (!user || !user.isAdmin) {
          res.status(300).send({ok: false, message: 'unauthorized'})
        } else if (!updatedRental) {
          res.status(400).send({ok: false, message: 'bad rental object'})
        } else {
          db.tables.Rentals.findOne({where: {id: updatedRental.id}}).then(rental => {
            if (!rental) {
              res.status(400).send({ok: false, message: 'record not found'})
            } else {
              rental.update(updatedRental).then(newRental => {
                res.send({ok: true, message: 'record updated', newRental})
              })
            }
          })
        }
      })
    }
  })

  // Registration Endpoints

  app.get('/registration/catalog', async (req, res) => {
    try {
      const state = await loadCatalogState(db);
      res.send({
        ok: true,
        useClassPackageCatalog: state.useClassPackageCatalog,
        packages: state.useClassPackageCatalog ? visibleClassPackages(state.packages, null) : [],
      });
    } catch (error) {
      console.error('Registration catalog error:', error);
      res.status(500).send({ ok: false, message: 'an internal error has occurred' });
    }
  })

  app.post('/registration/invite', async (req, res) => {
    try {
      const code = req.body.code;
      if (!code) {
        return res.status(400).send({ ok: false, message: 'no code given' });
      }

      const invite = await db.tables.Invites.findOne({ where: { code: code } });
      if (!invite) {
        return res.status(400).send({ ok: false, message: 'not a valid code' });
      }

      const state = await loadCatalogState(db);
      const body = { ok: true, message: 'code accepted', invite: invite };
      if (state.useClassPackageCatalog) {
        body.packages = inviteOnlyPackages(state.packages, invite.level);
      }
      return res.send(body);
    } catch (error) {
      console.error('Registration invite error:', error);
      return res.status(500).send({ ok: false, message: 'db error' });
    }
  })

  app.post('/registration/confirm', (req, res) => {
    let email = req.body.email

    let emailData = JSON.stringify(req.body)
      emailData = emailData.replace(/,/g, "<br>")
      console.log(emailData)
    if (email) {
      helpers.sendConfirmationEmails(email,emailData)
      res.send({ok: true, message: 'email sent'})
    } else {
      res.status(400).send({ok: false, message: 'no or bad email'})
    }
  })

  app.post('/registration/discount', (req, res) => {
    let code = req.body.code

    if (!code) {
      res.status(400).send({ok: false, message: 'no code given'})
    } else {
      db.tables.Discounts.findOne({where: {code: code}}).then((discount) => {
        if (!discount || discount.uses === 0) {
          res.status(400).send({ok: false, message: 'not a valid code'})
        } else {
          res.send({ok: true, message: 'code accepted', amount: discount.amount, code: discount.code})
        }
      })
    }
  })

  app.post('/invites/create', (req, res) => {
    if (!req.body.level || !req.body.description || !req.body.token) {
      res.status(400).send(JSON.stringify({ok: false, message: 'bad request'}))
    } else {
      let user = {}
      try {
        user = jwt.decode(req.body.token, config.auth.secret)
      } catch (e) {}
      db.tables.Users.findOne({where: {email: user.email, password: user.password}}).then((user) => {
        if (!user || !user.isAdmin) {
          res.status(403).send({ok: false, message: 'unauthorized'})
        } else {
          let code = helpers.randString()

          db.tables.Invites.create({type: req.body.description, code: code, level: req.body.level})
          .then((code) => {
            res.send({ok: true, message: 'code created'})
          })
          .catch(() => {
            res.status(500).send({ok: false, message: 'db error'})
          })
        }
      })
    }
  })

  app.post('/discounts/create', (req, res) => {
    if (!req.body.amount || !req.body.description || !req.body.token) {
      res.status(400).send(JSON.stringify({ok: false, message: 'bad request'}))
    } else {
      let user = {}
      try {
        user = jwt.decode(req.body.token, config.auth.secret)
      } catch (e) {}
      db.tables.Users.findOne({where: {email: user.email, password: user.password}}).then((user) => {
        if (!user || !user.isAdmin) {
          res.status(403).send({ok: false, message: 'unauthorized'})
        } else {
          let code = helpers.randString()
          req.body.amount = req.body.amount > 1 ? 1 : req.body.amount
          req.body.amount = req.body.amount < 0 ? 0 : req.body.amount

          db.tables.Discounts.create({type: req.body.description, code: code, amount: req.body.amount})
          .then((code) => {
            res.send({ok: true, message: 'code created'})
          })
          .catch(() => {
            res.status(500).send({ok: false, message: 'db error'})
          })
        }
      })
    }
  })

  // Creates a PayPal order without capturing it. The browser only approves the order.
  // /payments/paypal/capture-order captures and writes the purchase in one request.
  app.post('/payments/paypal/create-order', async (req, res) => {
    try {
      const flow = req.body.flow;
      warnIfPaypalNotConfigured();
      let userId = null;
      if (flow === 'registration' || flow === 'pole_quarterly' || flow === 'pole_48h') {
        const foundUser = await userFromToken(db, req.body.token);
        if (!foundUser) {
          return res.status(403).send({ ok: false, message: 'bad user token' });
        }
        userId = foundUser.id;
        if (flow !== 'registration') {
          const athlete = await db.tables.Athletes.findOne({ where: { id: req.body.athleteId } });
          if (!athlete || (!foundUser.isAdmin && athlete.userId !== foundUser.id)) {
            return res.status(400).send({ ok: false, message: 'athlete not found' });
          }
        }
      }
      const started = await startCheckout(db, { flow: flow, body: req.body, userId: userId });
      if (!started.ok) {
        return res.status(started.status || 400).send({ ok: false, message: started.message });
      }
      return res.send({ ok: true, orderID: started.orderID });
    } catch (error) {
      console.error('PayPal create order error:', error);
      return res.status(500).send({ ok: false, message: 'a db error has occurred' });
    }
  });

  // Captures the PayPal order and writes the registration, event, or rental.
  // Safe to call again for the same order, including after the tab has closed.
  app.post('/payments/paypal/capture-order', async (req, res) => {
    const orderID = req.body.orderID;
    if (!validPaypalId(orderID)) {
      return res.status(400).send({ ok: false, charged: false, message: 'missing payment details' });
    }
    try {
      const checkout = await db.tables.RegistrationCheckouts.findOne({ where: { paypalPaymentId: orderID } });
      if (!checkout) {
        return res.status(404).send({ ok: false, charged: false, message: 'checkout not found' });
      }
      const flow = checkout.flow || 'registration';
      if (flow === 'registration' || flow === 'pole_quarterly' || flow === 'pole_48h') {
        const foundUser = await userFromToken(db, req.body.token);
        if (!foundUser || foundUser.id !== checkout.userId) {
          return res.status(403).send({ ok: false, charged: false, message: 'bad user token' });
        }
      }
      const finished = await finishCheckout(db, checkout);
      if (!finished.ok) {
        return res.status(finished.status || 500).send({
          ok: false,
          charged: !!finished.charged,
          message: finished.message,
        });
      }
      return res.send({
        ok: true,
        message: 'purchase record saved',
        alreadySaved: !!finished.alreadySaved,
        emailSent: !!finished.emailSent,
        orderID: orderID,
        purchaseId: finished.purchaseId,
      });
    } catch (error) {
      console.error('PayPal capture order error:', orderID, error.message);
      return res.status(500).send({
        ok: false,
        charged: true,
        message: 'Your payment was received, but the registration is not saved yet.',
      });
    }
  });

  app.post('/registration/finalize', async (req, res) => {
    try {
      if (!req.body.purchaseInfo || !req.body.token) {
        return res.status(400).send({ ok: false, charged: true, message: 'missing purchase details' });
      }

      const foundUser = await userFromToken(db, req.body.token);
      if (!foundUser) {
        return res.status(403).send({ ok: false, charged: true, message: 'bad user token' });
      }

      const saved = await saveRegistrationPurchase(db, {
        userId: foundUser.id,
        purchaseInfo: req.body.purchaseInfo,
      });
      if (!saved.ok) {
        return res.status(saved.status || 400).send({ ok: false, charged: true, message: saved.message });
      }
      return res.send({
        ok: true,
        message: 'purchase record saved',
        alreadySaved: !!saved.alreadySaved,
        emailSent: !!saved.emailSent,
      });
    } catch (error) {
      console.error('Registration Finalize Error:', error);
      return res.status(500).send({ ok: false, charged: true, message: 'a db error has occurred', error: error.message });
    }
  });
  

    app.post('/event/finalize', async (req, res) => {
        try {
            if (!req.body.purchaseInfo) {
                return res.status(400).send({ok: false, message: 'missing purchase details'})
            }

            const saved = await saveEventPurchase(db, {
                flow: req.body.flow === 'compete' ? 'compete' : 'event_registration',
                purchaseInfo: req.body.purchaseInfo,
            })
            if (!saved.ok) {
                return res.status(saved.status || 400).send({ ok: false, message: saved.message })
            }
            res.send({
                ok: true,
                message: 'purchase record saved',
                purchaseId: saved.purchaseId,
                alreadySaved: !!saved.alreadySaved,
                emailSent: !!saved.emailSent,
            })
        } catch (error) {
            const info = req.body.purchaseInfo || {}
            const athleteInfo = info.athleteInfo || {}
            const payment = info['event-payment'] || {}
            // Log enough to manually recover a paid registration
            console.error('Error in /event/finalize:', {
                athleteName: athleteInfo.fname + ' ' + athleteInfo.lname,
                email: athleteInfo.email,
                paymentId: payment.paymentId,
                payerId: payment.payerId,
                errorMessage: error.message,
                errorStack: error.stack
            })
            res.status(500).send({ok: false, message: 'a db error has occurred', error: error.message})
        }
    })

    app.post('/event/confirm', (req, res) => {
        let email = req.body.email
        let event_athlete = req.body.purchaseInfo.athleteInfo
        let athleteData = {
          firstName: event_athlete.fname,
          lastName: event_athlete.lname,
          email: event_athlete.email,
          dob: event_athlete.dob,
          pr: event_athlete.pr,
          team: event_athlete.team,
          usatf: event_athlete.usatf,
          emergencyContactName: event_athlete['emergency-contact'],
          emergencyContactMDN: event_athlete['emergency-phone'],
          emergencyContactRelation: event_athlete['emergency-relation'],
          gender: event_athlete.gender,
          state: event_athlete.state,
          division: event_athlete.division,
          accomplishments: event_athlete.accomplishments,
          dates: event_athlete.dates1,
          age: event_athlete.age

      }
      let emailData = JSON.stringify(athleteData)
      emailData = emailData.replace(/,/g, "<br>")
      console.log(emailData)
        if (email) {
            // sendEventConfirmationEmails returns a promise; an unhandled
            // rejection here would crash the server, so log failures instead.
            helpers.sendEventConfirmationEmails(email, emailData)
                .catch((err) => console.error('Event confirmation email failed:', email, err.message))
            res.send({ok: true, message: 'email sent'})
        } else {
            res.status(400).send({ok: false, message: 'no or bad email'})
        }
    })
    app.post('/event/confirmdmv', (req, res) => {
      let email = req.body.email
      let event_athlete = req.body.purchaseInfo.athleteInfo
      let athleteData = {
        firstName: event_athlete.fname,
        lastName: event_athlete.lname,
        email: event_athlete.email,
        dob: event_athlete.dob,
        pr: event_athlete.pr,
        team: event_athlete.team,
        usatf: event_athlete.usatf,
        emergencyContactName: event_athlete['emergency-contact'],
        emergencyContactMDN: event_athlete['emergency-phone'],
        emergencyContactRelation: event_athlete['emergency-relation'],
        gender: event_athlete.gender,
        state: event_athlete.state,
        division: event_athlete.division,
        accomplishments: event_athlete.accomplishments,
        dates: event_athlete.dates1,
        age: event_athlete.age
    }
    let emailData = JSON.stringify(athleteData)
    emailData = emailData.replace(/,/g, "<br>")
    console.log(emailData)
      if (email) {
          // Returns a promise; log failures rather than crash on an unhandled rejection
          helpers.sendDMVEventConfirmationEmails(email, emailData, event_athlete.dates1)
              .catch((err) => console.error('DMV event confirmation email failed:', email, err.message))
          res.send({ok: true, message: 'email sent'})
      } else {
          res.status(400).send({ok: false, message: 'no or bad email'})
      }
  })

  app.get('/registration/options', (req, res) => {
    db.tables.TrainingOptions.findOne({where: {id: 1}}).then(options => {
      if (!options) {
        res.status(400).send({ok: false, message: 'record not found'})
      } else {
        res.send({ok: true, message: 'retrieved training options', options})
      }
    }).catch(e => {
      res.status(500).send({ok: false, message: 'an internal error has ocurred'})
    })
  })

  app.post('/registration/options', (req, res) => {
    db.tables.TrainingOptions.findOne({where: {id: 1}}).then(options => {
      if (!options) {
        let options = {
          fall: false,
          winter: false,
          spring: false,
          summer: true,
          youthAdult: true,
          dcv: false,
          balt: false,
          prep: false,
          ncs: false,
          cua: false,
          pg: false,
          pa: false
        }
        db.tables.TrainingOptions.create(options)
      } else {
        res.send({ok: true, message: 'retrieved training options', options})
      }
    }).catch(e => {
      res.status(500).send({ok: false, message: 'an internal error has ocurred'})
    })
  })

  // DELETE REQ?

  // End Registration Endpoints

  // Users Section
  app.post('/users/create', (req, res) => {
    if (!req.body.email || !req.body.password) {
      res.status(400).send(JSON.stringify({ok: false, message: 'bad request'}))
    } else {
      db.tables.Users.findOne({where: {email: req.body.email}}).then((user) => {
        if (user) {
          res.status(400).send(JSON.stringify({ok: false, message: 'user already exists'}))
        } else {
          let verificationCode = helpers.randString()
          helpers.sendCode(verificationCode, req.body.email)
          db.tables.Users.create({email: req.body.email, password: bcrypt.hashSync(req.body.password), verificationCode: verificationCode})
          res.send(JSON.stringify({ok: true, message: 'user created'}))
        }
      })
    }
  })

  app.post('/users/resend', (req, res) => {
    if (!req.body.email) {
      res.status(400).send(JSON.stringify({ok: false, message: 'bad request'}))
    } else {
      db.tables.Users.findOne({where: {email: req.body.email}}).then((user) => {
        if (!user) {
          res.status(403).send(JSON.stringify({ok: false, message: 'user does not exist'}))
        } else {
          helpers.sendCode(user.verificationCode, user.email)
          res.send({ok: true, message: 'resent'})
        }
      }).catch((error) => {
        res.status(500).send({ok: false, message: 'an unknown error has occurred'})
      })
    }
  })

  app.post('/users/authenticate', (req, res) => {
    if (!req.body.email || !req.body.password) {
      res.status(400).send(JSON.stringify({ok: false, message: 'bad request'}))
    } else {
      db.tables.Users.findOne({where: {email: req.body.email}}).then((user) => {
        if (!user || !bcrypt.compareSync(req.body.password, user.password)) {
          res.status(403).send(JSON.stringify({ok: false, message: 'username or password incorrect'}))
        } else if (!user.verified) {
          res.status(403).send(JSON.stringify({ok: false, message: 'unverified'}))
        } else {
          let token = jwt.encode(user, config.auth.secret)
          res.send(JSON.stringify({ok: true, message: 'user authenticated', token: token}))
        }
      })
    }
  })

  app.post('/users/token', (req, res) => {
    let token = req.body.token
    if (!token) {
      res.status(403).send(JSON.stringify({ok: false, message: 'bad or no token'}))
    } else {
      let user = null
      try {
        user = jwt.decode(token, config.auth.secret)
      } catch (e) {

      }
      if (user) {
        db.tables.Users.findOne({where: {email: user.email, password: user.password}}).then((foundUser) => {
          if (foundUser) {
            res.send(JSON.stringify({ok: true, message: 'user authenticated', token: token}))
          } else {
            res.status(403).send(JSON.stringify({ok: false, message: 'invalid user token'}))
          }
        })
      } else {
        res.status(403).send(JSON.stringify({ok: false, message: 'bad or no token'}))
      }
    }
  })

  app.post('/users/update', async (req, res) => {
    try {
      if (!req.body.token) {
        return res.status(403).send(JSON.stringify({ok: false, message: 'bad or no token'}))
      }

      let user = null
      try {
        user = jwt.decode(req.body.token, config.auth.secret)
      } catch (e) {
        return res.status(403).send(JSON.stringify({ok: false, message: 'invalid token'}))
      }

      if (!user || !user.email || !user.password) {
        return res.status(403).send(JSON.stringify({ok: false, message: 'invalid token data'}))
      }

      const existingUser = await db.tables.Users.findOne({where: {email: user.email, password: user.password}})
      
      if (!existingUser) {
        return res.status(403).send(JSON.stringify({ok: false, message: 'user does not exist'}))
      }

      const newPassword = req.body.newInfo?.password ? bcrypt.hashSync(req.body.newInfo.password) : user.password
      const newName = req.body.newInfo?.name ? req.body.newInfo.name : user.name

      const updatedUser = await existingUser.update({
        password: newPassword,
        name: newName
      })

      const token = jwt.encode(updatedUser, config.auth.secret)
      res.send(JSON.stringify({ok: true, message: 'user profile updated', token: token}))

    } catch (error) {
      console.error('Error in /users/update:', error)
      res.status(500).send(JSON.stringify({ok: false, message: 'Internal server error'}))
    }
  })

  app.get('/users/verify', (req, res) => {
    let code = req.query.code
    if (code) {
      db.tables.Users.findOne({where: {verificationCode: code}}).then((user) => {
        if (!user) {
          res.status(400).redirect('/')
        } else {
          if (!user.verified) {
            db.tables.Users.update({verified: true}, {where: {id: user.id}})
            res.redirect('/login/#justVerified=true')
          } else {
            res.redirect('/login/#alreadyVerified=true')
          }
        }
      })
    } else {
      res.status(400).redirect('/')
    }
  })

  app.post('/users/forgot', (req, res) => {
    if (!req.body.email) {
      res.status(400).send(JSON.stringify({ok: false, message: 'bad request'}))
    } else {
      db.tables.Users.findOne({where: {email: req.body.email}}).then((user) => {
        if (!user) {
          res.status(403).send(JSON.stringify({ok: false, message: 'user does not exist'}))
        } else {
          let newPass = helpers.randString()
          db.tables.Users.update({password: bcrypt.hashSync(newPass)}, {where: {id: user.id}}).then(() => {
            helpers.resetPass(newPass, user.email)
            res.send(JSON.stringify({ok: true, message: 'temporary password sent'}))
          })
        }
      })
    }
  })

  app.post('/users/info', (req, res) => {
    let token = req.body.token
    if (!token) {
      res.status(403).send(JSON.stringify({ok: false, message: 'bad or no token'}))
    } else {
      let user = null
      try {
        user = jwt.decode(token, config.auth.secret)
      } catch (e) {
      }
      if (user) {
        db.tables.Users.findOne({where: {email: user.email, password: user.password}}).then((foundUser) => {
          if (foundUser) {
            if (foundUser.isAdmin) {
              db.tables.Purchases.findAll().then((purchases) => {
                db.tables.Athletes.findAll().then((athletes) => {
                  let quarter = helpers.getCurrentQuarter()

                  let year = new Date().getFullYear()
                  athletes = athletes.map(athlete => {
                    let currentlyRegistered = false
                    for (let i = 0; i < purchases.length; i++) {
                      let purchaseYear = new Date(purchases[i].createdAt).getFullYear()

                      if (purchases[i].athleteId === athlete.id && purchases[i].quarter.indexOf(quarter) !== -1) {

                        if (quarter === "winter" && ((purchaseYear === year) || purchaseYear+1 === year)){
                          currentlyRegistered = true
                          break
                        }else if(purchaseYear === year){
                          currentlyRegistered = true
                          break
                        }

                      }
                    }
                    athlete.dataValues.currentlyRegistered = currentlyRegistered
                    return athlete
                  })
                  // Flag athletes who have a DCV mobile app profile linked to
                  // their training record (athleteProfiles.athleteId). Read-only.
                  db.tables.AthleteProfiles.findAll({
                    attributes: ['athleteId'],
                    where: {athleteId: {[db.tables.schema.Sequelize.Op.ne]: null}}
                  }).then((profiles) => {
                    let onApp = new Set(profiles.map((p) => p.athleteId))
                    athletes.forEach((athlete) => {
                      athlete.dataValues.dcvMobileApp = onApp.has(athlete.id) ? 'Yes' : ''
                    })
                  }).catch((err) => {
                    console.error('Could not load mobile app profiles for admin info', err)
                  }).then(() => db.tables.Invites.findAll()).then((invites) => {
                    db.tables.Discounts.findAll().then((discounts) => {
                      let user = {
                        id: foundUser.id,
                        email: foundUser.email,
                        name: foundUser.name,
                        isAdmin: foundUser.isAdmin
                      }
                      let Op = db.tables.schema.Sequelize.Op
                      // The table shows the package name and the grant this purchase created.
                      // membership itself stays pkg:<id>. A lookup failure still returns the raw rows.
                      Promise.all([
                        db.tables.ClassPackages.findAll({attributes: ['id', 'name']}),
                        db.tables.CreditGrants.findAll({
                          attributes: ['purchaseId', 'quantity'],
                          where: {purchaseId: {[Op.ne]: null}}
                        })
                      ]).then(([packages, grants]) => {
                        applyPurchaseMembershipLabels(purchases, packages, grants)
                      }).catch((err) => {
                        console.error('Could not label package purchases for admin info', err)
                      }).then(() => {
                        res.status(200).send({ok: true, message: 'found user info', user: user, athletes: athletes, invites: invites, discounts: discounts, purchases: purchases})
                      })
                    })
                  })
                })
              })

            } else {
              db.tables.Purchases.findAll({where: {userId: foundUser.id}}).then((purchases) => {
                db.tables.Athletes.findAll({
                  where: {userId: foundUser.id},
                  include: [{model: db.tables.AthleteProfiles, as: 'athleteProfile'}]
                }).then((athletes) => {
                  let quarter = helpers.getCurrentQuarter()
                  let year = new Date().getFullYear()
                  athletes = athletes.map(athlete => {
                    let currentlyRegistered = false
                    for (let i = 0; i < purchases.length; i++) {
                      let purchaseYear = new Date(purchases[i].createdAt).getFullYear()

                      if (purchases[i].athleteId === athlete.id && purchases[i].quarter.indexOf(quarter) !== -1) {

                        if (quarter === "winter" && ((purchaseYear === year) || purchaseYear+1 === year)){
                          currentlyRegistered = true
                          break
                        }else if(purchaseYear === year){
                          currentlyRegistered = true
                          break
                        }

                      }
                    }
                    athlete.dataValues.currentlyRegistered = currentlyRegistered
                    return athlete
                  })
                  let user = {
                    id: foundUser.id,
                    email: foundUser.email,
                    name: foundUser.name,
                    isAdmin: foundUser.isAdmin
                  }
                  res.status(200).send({ok: true, message: 'found user info', athletes: athletes, purchases: purchases, user})
                })
              })
            }
          } else {
            res.status(403).send(JSON.stringify({ok: false, message: 'invalid user token'}))
          }
        })
      } else {
        res.status(403).send(JSON.stringify({ok: false, message: 'bad or no token'}))
      }
    }
  })

  app.post('/users/isadmin', (req, res) => {
    let token = req.body.token
    if (!token) {
      res.status(403).send(JSON.stringify({ok: false, message: 'bad or no token'}))
    } else {
      let user = null
      try {
        user = jwt.decode(token, config.auth.secret)
      } catch (e) {
      }
      if (!user) {
        res.status(403).send(JSON.stringify({ok: false, message: 'invalid user token'}))
      } else {
        db.tables.Users.findOne({where: {id: user.id}}).then(foundUser => {
          if (foundUser) {
            res.send({ok: true, isAdmin: user.isAdmin, message: 'user Found'})
          } else {
            res.status(403).send({ok: false, message: 'user not found'})
          }
        })
      }
    }
  })
  // End Users Section

  // Add Mobile App Endpoints from a separate file
  addMobileAppRoutes(app, db);

  // Admin Endpoints

  app.post('/discounts/delete', (req, res) => {
    let token = req.body.token
    let discountId = req.body.discountId
    if (!token) {
      res.status(403).send(JSON.stringify({ok: false, message: 'bad or no token'}))
    } else {
      let user = null
      try {
        user = jwt.decode(token, config.auth.secret)
      } catch (e) {}
      db.tables.Users.findOne({where: {email: user.email, password: user.password}}).then((foundUser) => {
        if (foundUser.isAdmin) {
          db.tables.Discounts.destroy({where: {id: discountId}}).then((numDeleted) => {
            if (numDeleted !== 0) {
              res.status(200).send({ok: true, message: 'discount code deleted'})
            } else {
              res.status(400).send({ok: false, message: 'discount code not found'})
            }
          })
        }
      })
    }
  })

  app.post('/invites/delete', (req, res) => {
    let token = req.body.token
    let inviteId = req.body.inviteId
    if (!token) {
      res.status(403).send(JSON.stringify({ok: false, message: 'bad or no token'}))
    } else {
      let user = null
      try {
        user = jwt.decode(token, config.auth.secret)
      } catch (e) {}
      db.tables.Users.findOne({where: {email: user.email, password: user.password}}).then((foundUser) => {
        if (foundUser.isAdmin) {
          db.tables.Invites.destroy({where: {id: inviteId}}).then((numDeleted) => {
            if (numDeleted !== 0) {
              res.status(200).send({ok: true, message: 'discount code deleted'})
            } else {
              res.status(400).send({ok: false, message: 'discount code not found'})
            }
          })
        }
      })
    }
  })

  // Catchall redirect to home page
  app.get('*', (req, res) => {
    res.redirect('/')
  })
}
