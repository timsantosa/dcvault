const fs = require('fs')
const path = require('path')

// The registration page is a React 15 client file that Jest here doesn't
// compile, so check the displayed Fly-Kids label in the source text.
describe('Fly-Kids registration label', () => {
  const source = fs.readFileSync(
    path.join(__dirname, '..', '..', 'client', 'react', 'register.jsx'),
    'utf8'
  )

  test('shows ages 6-12', () => {
    expect(source).toContain('Fly-Kids (6-12) + Camps')
  })

  test('no longer shows ages 7-11', () => {
    expect(source).not.toContain('Fly-Kids (7-11)')
  })
})
