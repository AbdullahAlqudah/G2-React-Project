import test from 'node:test'
import assert from 'node:assert/strict'
import { revenueByCurrency, revenueCurrencies, monthlyRevenueFor, monthlyUserGrowth, activityDetails } from './dashboardData.js'
import { translateUi } from '../../../components/common/localeText.js'

test('dashboard keeps currencies separate and parses API decimal totals', () => {
  const totals = [{ currency:'USD', total:'25.75' }, { currency:'JOD', total:'9.125' }]
  const months = [{ month:'2026-01',revenue:[{currency:'EUR',total:'3'}] }]
  assert.deepEqual(revenueByCurrency(totals), [{currency:'JOD',total:9.125},{currency:'USD',total:25.75}])
  assert.deepEqual(revenueCurrencies(totals,months),['EUR','JOD','USD'])
  assert.deepEqual(revenueByCurrency([{currency:'USD',total:null},{currency:'bad!ie',total:25}]),[])
  assert.deepEqual(revenueByCurrency(null),[])
})

test('monthly charts preserve the server month, distinguish zero from unknown and select only one currency', () => {
  const months = [
    {month:'2026-03',revenue:[{currency:'JOD',total:'8.500'},{currency:'USD',total:'21'}]},
    {month:'2026-01',revenue:[]},
    {month:'2026-02'},
    {month:'2026-04',revenue:[{currency:'JOD',total:null}]},
  ]
  assert.deepEqual(monthlyRevenueFor(months,'JOD'), [
    {month:'2026-01',total:0},{month:'2026-02',total:null},{month:'2026-03',total:8.5},{month:'2026-04',total:null},
  ])
  assert.equal(monthlyRevenueFor(months,'USD')[2].total,21)
  assert.deepEqual(monthlyRevenueFor(months,undefined),[])
})

test('user growth uses backend totals instead of inventing missing categories', () => {
  assert.deepEqual(monthlyUserGrowth([{month:'2026-01',students:3,instructors:2,total:6},{month:'2026-02',students:0}]),[
    {month:'2026-01',students:3,instructors:2,total:6},
    {month:'2026-02',students:0,instructors:null,total:null},
  ])
})

test('activity links are scoped to known admin routes and preserve user content', () => {
  assert.deepEqual(activityDetails({type:'user_registered',reference_id:7,description:'Amina Hassan registered.'}),{label:'New user registration',text:'Amina Hassan',to:'/admin/users/7'})
  assert.equal(activityDetails({type:'payment_completed',reference_id:'9',description:'Order #9 was paid.'}).to,'/admin/transactions/9')
  assert.equal(activityDetails({type:'course_created',reference_id:'../users'}).to,null)
  assert.equal(activityDetails({type:'constructor',reference_id:1}).to,null)
})

test('dashboard labels translate in both themes and languages without altering currency codes', () => {
  for (const key of ['Approved instructors','Suspended courses','Revenue','Top courses by enrollments','Recent activity','View transactions']) {
    assert.notEqual(translateUi('ar',key),key)
    assert.equal(translateUi('en',key),key)
  }
  assert.equal(translateUi('ar','JOD'),'JOD')
})
