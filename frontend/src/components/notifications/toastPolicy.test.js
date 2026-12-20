import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createToastMiddleware, toastActionKey } from './toastPolicy.js'
import { createToastStore } from './toastStore.js'
import { toastText } from './toastMessages.js'

function thunk(prefix, phase, arg, requestId = '1', extras = {}) {
  return { type: prefix + '/' + phase, meta: { arg, requestId, requestStatus: phase, ...extras } }
}
function mutation(api, endpointName, originalArgs, phase = 'fulfilled', id = '1') {
  return thunk(api + '/executeMutation', phase, { type: 'mutation', endpointName, originalArgs }, id)
}
function setup() {
  const store = createToastStore()
  const forwarded = []
  const dispatch = createToastMiddleware(store)() (action => { forwarded.push(action); return action })
  return { store, dispatch, forwarded }
}
test('explicit mutations use relevant notifications; background operations are silent', () => {
  assert.equal(toastActionKey(mutation('dev1Api','write',{url:'/admin/courses/2/suspend',method:'POST'})), 'suspended')
  assert.equal(toastActionKey(mutation('instructorApi','action',{url:'/instructor/courses/2/request-approval',method:'POST'})), 'approvalRequested')
  assert.equal(toastActionKey(mutation('studentApi','saveLessonProgress',{data:{action:'complete'}})), 'lessonComplete')
  for (const endpoint of ['savePlacementAnswer','saveCourseQuizAnswer','unknown']) {
    assert.equal(toastActionKey(mutation('studentApi',endpoint,{})), null)
  }
  assert.equal(toastActionKey(mutation('studentApi','saveLessonProgress',{data:{action:'watch'}})), null)
  assert.equal(toastActionKey(thunk('cart/fetch','fulfilled')), null)
  assert.equal(toastActionKey(mutation('dev1Api','write',{method:'GET'})), null)
  assert.equal(toastActionKey(thunk('checkout/start','fulfilled')), 'errorOnly')
})
test('middleware only emits after matching pending and settled actions', () => {
  const { store, dispatch, forwarded } = setup()
  const success = thunk('cart/change','fulfilled',{action:'add'})
  dispatch(success)
  assert.equal(store.getSnapshot().length,0)
  dispatch(thunk('cart/change','pending',{action:'add'}))
  assert.equal(store.getSnapshot().length,0)
  assert.equal(dispatch(success),success)
  dispatch(success)
  assert.equal(forwarded.length,4)
  assert.deepEqual(store.getSnapshot().map(({kind,key})=>({kind,key})),[{kind:'success',key:'cartAdd'}])
})
test('rejections never emit success or show raw backend payload; ignored when stale or aborted', () => {
  const { store, dispatch } = setup()
  for (const [id,extra,payload] of [['1',{aborted:true},{}],['2',{condition:true},{}],['3',{}, {status:'SESSION_CHANGED'}]]) {
    dispatch(thunk('wishlist/change','pending',{},id))
    dispatch({...thunk('wishlist/change','rejected',{},id,extra),payload})
  }
  assert.equal(store.getSnapshot().length,0)
  dispatch(thunk('checkout/start','pending',{},'4'))
  dispatch(thunk('checkout/start','fulfilled',{},'4'))
  assert.equal(store.getSnapshot().length,0)
  dispatch(thunk('checkout/start','pending',{},'5'))
  dispatch({...thunk('checkout/start','rejected',{},'5'),payload:{message:'private server data'}})
  assert.deepEqual(store.getSnapshot().map(({kind,key})=>({kind,key})),[{kind:'error',key:'error'}])
})
test('a fulfilled transport with a failed application result is not a success', () => {
  const { store, dispatch } = setup()
  dispatch(mutation('studentApi','gradeCourseAttempt',{},'pending'))
  dispatch({...mutation('studentApi','gradeCourseAttempt',{},'fulfilled'),payload:{data:{status:'failed'}}})
  assert.deepEqual(store.getSnapshot().map(({kind,key})=>({kind,key})),[{kind:'error',key:'error'}])
})
test('session transitions dismiss alerts and discard outstanding mutation outcomes', () => {
  const { store, dispatch } = setup()
  store.publish('success','saved')
  dispatch(mutation('studentApi','completeCourse',{},'pending'))
  dispatch({type:'auth/clearSession'})
  dispatch(mutation('studentApi','completeCourse',{},'fulfilled'))
  assert.equal(store.getSnapshot().length,0)
})
test('notification store deduplicates and limits alerts; labels translate both ways', () => {
  const store = createToastStore()
  let changes = 0
  const unsubscribe = store.subscribe(()=>changes++)
  store.publish('success','saved')
  store.publish('success','saved')
  assert.equal(changes,1)
  for (const key of ['deleted','cartAdd','cartRemove','enrolled']) store.publish('success',key)
  assert.equal(store.getSnapshot().length,4)
  assert.ok(!store.getSnapshot().some(item=>item.key==='saved'))
  const id = store.getSnapshot()[0].id
  store.dismiss(id)
  assert.equal(store.getSnapshot().length,3)
  assert.notEqual(toastText('cartAdd','en'),toastText('cartAdd','ar'))
  assert.match(toastText('error','ar'),/[\u0600-\u06ff]/)
  unsubscribe()
  store.clear()
  assert.equal(store.getSnapshot().length,0)
})
