import { test, expect, type Locator, type Page } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { supabaseRefForBuild } from './supabase-ref'
test.use({browserName:'webkit'})
const ME='11111111-1111-4111-8111-111111111111',PEER='22222222-2222-4222-8222-222222222222',CONV='44444444-4444-4444-8444-444444444444'
async function fixture(page:Page,{lang='en',archived=false,unread=false,muted=false,live=false}={}){
 const profile={id:ME,nickname:'Buyer',avatar_url:null,tos_version:CURRENT_CONSENT_VERSION,suspension_level:0,suspended_until:null}
 const conv={id:CONV,buyer_id:ME,seller_id:PEER,is_direct:true,item_id:null,item:null,buyer:profile,seller:{id:PEER,nickname:'Demo seller',avatar_url:null},created_at:'2026-09-16T10:00:00Z',last_message_at:'2026-09-16T10:00:00Z',is_pinned_buyer:false,is_pinned_seller:false,is_muted_buyer:muted,is_muted_seller:false,is_unread_buyer:unread,is_unread_seller:false,latest_messages:[] as any[],unread_messages:[]}
 let rejectPin=false, rejectUnarchive=false, rejectUnread=false
 const writes:{path:string;body:any}[]=[], messages:any[]=[]
 await page.addInitScript(([ref,id,lang])=>{
  localStorage.setItem('welcomed','1');localStorage.setItem('lang',lang);localStorage.setItem('theme_pref','light')
  const generation='inbox-actions';localStorage.setItem(`sb-${ref}-auth-token`,JSON.stringify({tag:'caaci-auth-value-v2',generation,value:JSON.stringify({access_token:'stub',refresh_token:'stub',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,user:{id,email:'test@example.invalid',aud:'authenticated',role:'authenticated'}})}))
  localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`,JSON.stringify({v:2,mode:'allowed',generation}))
 },[supabaseRefForBuild(),ME,lang])
 await page.routeWebSocket(/supabase\.co/,socket=>{
  if(!live)return socket.close()
  // Every join is acknowledged and nothing is delivered. Without a connection the site reads the inbox anew every few
  // seconds, and that would hide a read that is missing.
  socket.onMessage(message=>{
   if(typeof message!=='string')return
   const [joinRef,ref,topic,event,payload]=JSON.parse(message)
   const postgres_changes=(payload.config?.postgres_changes||[]).map((filter:object,index:number)=>({...filter,id:index+1}))
   socket.send(JSON.stringify([joinRef,ref,topic,'phx_reply',{status:'ok',response:event==='phx_join'?{postgres_changes}:{}}]))
  })
 })
 await page.route(url=>url.pathname.startsWith('/api/'),r=>r.fulfill({contentType:'application/json',body:'{"flagged":false,"categories":[],"messages":[],"events":[]}'}))
 await page.route('**/*.supabase.co/**',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname,body=req.postDataJSON()
  if(req.method()!=='GET')writes.push({path,body})
  let data:any=[]
  if(path.endsWith('/get_my_profile'))data=profile
  else if(path.endsWith('/profiles'))data=[profile]
  else if(path.endsWith('/set_conversation_read_state')){
   expect(body.expected_user_id_in).toBe(ME);expect(body.conversation_id_in).toBe(CONV)
   conv.is_unread_buyer=body.unread_in;data=null
  }else if(path.endsWith('/archive_conversation')){archived=true;data=null}
  else if(path.endsWith('/unarchive_conversation')){
   expect(body).toEqual({conversation_id_in:CONV,expected_user_id_in:ME})
   if(rejectUnarchive)return route.abort()
   archived=false;data=null
  }else if(path.endsWith('/messages')){
   // The server stores the message, moves the preview and takes the conversation out of both archives.
   if(req.method()==='POST'){
    messages.push({...body,is_read:false,created_at:new Date().toISOString(),sender:profile})
    archived=false;conv.latest_messages=messages.slice(-1);data=conv.latest_messages
   }else data=url.searchParams.get('conversation_id')===`eq.${CONV}`?messages:[]
  }
  else if(path.endsWith('/conversation_archives'))data=archived&&!url.searchParams.has('conversation_id')?[{conversation_id:CONV}]:[]
  else if(path.endsWith('/conversations')){
   if(req.method()==='PATCH'){
    if(rejectPin)return route.fulfill({status:406,contentType:'application/json',body:JSON.stringify({code:'PGRST116',message:'0 rows'})})
    Object.assign(conv,body)
   }
   if(rejectUnread&&url.searchParams.get('select')?.includes('unread_messages'))return route.abort()
   data=url.searchParams.get('id')?.startsWith('gt.')?[]:[conv]
  }
  if(req.headers().accept?.includes('vnd.pgrst.object')&&Array.isArray(data))data=data[0]??null
  return route.fulfill({contentType:'application/json',body:JSON.stringify(data)})
 })
 return {conv,writes,rejectPin:()=>{rejectPin=true},rejectUnarchive:()=>{rejectUnarchive=true},rejectUnread:()=>{rejectUnread=true},archived:()=>archived}
}
async function menu(page:Page,label:string){
 await page.locator('.conv-item').click({button:'right'})
 await page.locator('.uni-actionsheet__cell').filter({hasText:new RegExp(`^${label}$`)}).click()
}
for(const [device,width,height] of [['phone',390,844],['desktop',1440,900]] as const){
 test(`${device}: empty direct thread pin and manual unread persist; archive clears list and badge`,async({page})=>{
  await page.setViewportSize({width,height});const state=await fixture(page);await page.goto('/#/pages/messages/index')
  await expect(page.locator('.conv-item')).toBeVisible()
  await menu(page,'Pin');await expect(page.locator('.pin-badge')).toBeVisible();expect(state.conv.is_pinned_buyer).toBe(true)
  await page.reload();await expect(page.locator('.pin-badge')).toBeVisible()
  await menu(page,'Mark unread');await expect(page.locator('.conv-item')).toHaveAttribute('aria-label',/Unread/)
  expect(state.conv.is_unread_buyer).toBe(true);expect(state.conv.is_unread_seller).toBe(false)
  await page.reload();await expect(page.locator('.conv-item')).toHaveAttribute('aria-label',/Unread/)
  await menu(page,'Archive Conversation');await page.locator('.uni-modal__btn_primary').click()
  await expect(page.locator('.conv-item')).toHaveCount(0);expect(state.archived()).toBe(true)
  await page.reload();await expect(page.locator('.conv-item')).toHaveCount(0)
  expect(state.writes.filter(w=>w.path.endsWith('/messages'))).toHaveLength(0)
 })
}
test('pin failure is visible and does not falsely mark the conversation pinned',async({page})=>{
 const state=await fixture(page);state.rejectPin();await page.goto('/#/pages/messages/index')
 await expect(page.locator('.conv-item')).toBeVisible();await menu(page,'Pin')
 await expect(page.locator('.uni-simple-toast__text')).toBeVisible()
 await expect(page.locator('.pin-badge')).toHaveCount(0);expect(state.conv.is_pinned_buyer).toBe(false)
})

const row=(page:Page)=>page.locator('.conv-item')
const tab=(page:Page,name:string)=>page.getByRole('tab',{name,exact:true})
const toast=(page:Page)=>page.locator('.uni-toast__content, .uni-simple-toast__text')
const openTo=(page:Page,px:number)=>expect(row(page)).toHaveCSS('transform',`matrix(1, 0, 0, 1, ${px}, 0)`)
/** The class says it at once; an opening strip is still at 0 when its transition starts. */
const stayedShut=(page:Page)=>expect(page.locator('.conv-row.is-swiped')).toHaveCount(0,{timeout:1})
async function inbox(page:Page,options:Parameters<typeof fixture>[1]={},filter?:string){
 const state=await fixture(page,{live:true,...options});await page.goto('/#/pages/messages/index')
 await expect(tab(page,'All')).toBeVisible()
 if(filter){await tab(page,filter).click();await expect(row(page)).toBeVisible()}
 return state
}
/** One finger, `distance` pixels to the left. */
const swipe=(page:Page,distance:number)=>page.locator('.conv-row').evaluate((el,distance)=>{
 for(const [type,x] of [['touchstart',300],['touchmove',300-distance],['touchend',300-distance]] as const){
  const point={identifier:1,clientX:x,clientY:20,pageX:x,pageY:20,force:1}
  el.dispatchEvent(Object.assign(new Event(type,{bubbles:true,cancelable:true}),{touches:type==='touchend'?[]:[point],changedTouches:[point]}))
 }
},distance)

for(const [device,width,height] of [['phone',390,844],['desktop',1440,900]] as const){
 test(`${device}: an archived conversation stays within reach under Archived and opens there`,async({page})=>{
  await page.setViewportSize({width,height});const state=await inbox(page)
  await menu(page,'Archive Conversation');await page.locator('.uni-modal__btn_primary').click()
  await expect(page.getByText('No matching chats')).toBeVisible();expect(state.archived()).toBe(true)
  await expect(page.getByRole('tab')).toHaveText(['All','Unread','Items','Archived'])
  await tab(page,'Archived').click();await expect(row(page)).toBeVisible()
  for(const other of ['Unread','Items','All']){
   await tab(page,other).click();await expect(page.getByText('No matching chats')).toBeVisible();await expect(row(page)).toHaveCount(0)
  }
  await tab(page,'Archived').click();await row(page).click()
  if(device==='phone')await expect(page).toHaveURL(/pages\/chat\/index\?id=/)
  else{await expect(page.locator('.msg-thread-pane .input-bar')).toBeVisible();await expect(row(page)).toHaveAttribute('aria-current','true')}
  // Reading it does not bring it back.
  expect(state.archived()).toBe(true)
 })
 for(const way of ['its menu','its strip','the keyboard'] as const)test(`${device}: brought back by ${way}, it is under All again with its unread state`,async({page})=>{
  await page.setViewportSize({width,height});const state=await inbox(page,{archived:true,unread:true},'Archived')
  await expect(row(page)).toHaveAttribute('aria-label',/Demo seller/);await expect(row(page)).not.toHaveAttribute('aria-label',/Unread/)
  const strip=page.locator('.swipe-act');await expect(strip).toHaveCount(1);await expect(strip).toHaveAccessibleName('Unarchive')
  if(way==='its menu'){
   if(device==='phone')await row(page).click({button:'right'})
   else{await row(page).focus();await page.keyboard.press('Shift+F10')}
   const cells=page.locator('.uni-actionsheet__menu .uni-actionsheet__cell')
   await expect(cells).toHaveText(['Unarchive']);await cells.click()
  }else if(way==='its strip'){
   // A third of its own width opens it: 24 of 70 pixels.
   await swipe(page,20);await stayedShut(page);await swipe(page,30);await openTo(page,-70)
   await strip.click()
  }else{
   await strip.focus();await openTo(page,-70)
   await page.keyboard.press(device==='phone'?'Enter':'Space')
  }
  await expect(toast(page)).toHaveText('Moved back to your messages');expect(state.archived()).toBe(false)
  await expect(page.getByText('No matching chats')).toBeVisible();await expect(tab(page,'Archived')).toHaveAttribute('aria-selected','true')
  await tab(page,'All').click();await expect(row(page)).toHaveAttribute('aria-label',/Unread/)
  expect(state.writes.filter(w=>w.path.endsWith('/unarchive_conversation'))).toHaveLength(1)
 })
 for(const [what,muted,marked] of [['an unread',false,3],['a muted unread',true,1]] as const)test(`${device}: ${what} conversation has no mark under Archived when the unread state cannot be read, and has it again under All`,async({page})=>{
  await page.setViewportSize({width,height});const state=await inbox(page,{unread:true,muted})
  const marks=page.locator('.conv-name.unread,.conv-preview.unread,.unread-dot,.muted-dot');await expect(marks).toHaveCount(marked)
  state.rejectUnread();await menu(page,'Archive Conversation');await page.locator('.uni-modal__btn_primary').click()
  await expect(toast(page)).toHaveText('Archived')
  await tab(page,'Archived').click();await expect(row(page)).toHaveAttribute('aria-label',/Demo seller/)
  await expect(row(page)).not.toHaveAttribute('aria-label',/Unread/);await expect(marks).toHaveCount(0)
  await menu(page,'Unarchive');await expect(toast(page)).toHaveText('Moved back to your messages')
  await tab(page,'All').click();await expect(row(page)).toBeVisible();await expect(marks).toHaveCount(marked)
  if(!muted)await expect(row(page)).toHaveAttribute('aria-label',/Unread/)
 })
 test(`${device}: an unarchive that fails says so and leaves the conversation where it is`,async({page})=>{
  await page.setViewportSize({width,height});const state=await inbox(page,{archived:true},'Archived');state.rejectUnarchive()
  await menu(page,'Unarchive');await expect(toast(page)).toHaveText(/Couldn't reach the server/)
  await expect(row(page)).toBeVisible();await tab(page,'All').click();await expect(page.getByText('No matching chats')).toBeVisible()
 })
 test(`${device}: an own message brings the conversation back while its chat stays open`,async({page})=>{
  await page.setViewportSize({width,height});await inbox(page,{archived:true},'Archived');await row(page).click()
  const composer=page.locator('.msg-input textarea');await composer.fill('On my way')
  if(device==='desktop')await page.locator('.msg-thread-pane > *').evaluate(el=>{(el as HTMLElement).dataset.sameNode='yes'})
  await page.getByRole('button',{name:'Send message',exact:true}).click();await expect(page.locator('.message-list')).toContainText('On my way')
  if(device==='phone')await page.goBack()
  await expect(page.getByText('No matching chats')).toBeVisible();await expect(tab(page,'Archived')).toHaveAttribute('aria-selected','true')
  await tab(page,'All').click();await expect(row(page)).toContainText('On my way')
  if(device==='desktop'){
   await expect(row(page)).toHaveAttribute('aria-current','true')
   await expect(page.locator('.msg-thread-pane [data-same-node]')).toContainText('On my way')
  }
 })
}
test('the strip of a conversation that is not archived keeps its three actions and closes with the filter',async({page})=>{
 await inbox(page,{unread:true});const strip=page.locator('.swipe-act')
 await expect(strip).toHaveText(['Pin','Mark read','Archive'])
 await swipe(page,60);await stayedShut(page);await swipe(page,80);await openTo(page,-210)
 await tab(page,'Unread').click();await expect(row(page)).toBeVisible();await openTo(page,0)
})
/** On how many lines each of these labels stands. */
const lines=(labels:Locator)=>labels.evaluateAll(els=>els.map(el=>{
 const texts=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),range=document.createRange();let count=0
 while(texts.nextNode()){range.selectNodeContents(texts.currentNode);count+=range.getClientRects().length}
 return count
}))
for(const [lang,names] of [['en',['All','Unread','Items','Archived']],['zh',['全部','未读','商品','已归档']]] as const){
 test(`320 px, ${lang}: the four filters stand on one line, the page is no wider than the window and no label is broken`,async({page})=>{
  await page.setViewportSize({width:320,height:568});await fixture(page,{lang,archived:true});await page.goto('/#/pages/messages/index')
  const chips=page.getByRole('tab');await expect(chips).toHaveText([...names])
  // Until the site's own font has arrived one of the system stands in, and that can be wider.
  for(const font of ['','Verdana,"DejaVu Sans",sans-serif']){
   if(font)await page.addStyleTag({content:`.mf-chip-label{font-family:${font}!important}`})
   const boxes=await chips.evaluateAll(els=>els.map(el=>{const {top,left,right}=el.getBoundingClientRect();return{top,left,right}}))
   expect(new Set(boxes.map(box=>box.top)).size).toBe(1);expect(await lines(chips)).toEqual([1,1,1,1])
   expect(boxes[0].left).toBe(16);expect(boxes[3].right,`right edge, ${font||'own font'}`).toBeLessThanOrEqual(304)
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320)
  }
  await tab(page,names[3]).click();await expect(row(page)).toBeVisible();expect(await lines(page.locator('.swipe-act'))).toEqual([1])
 })
}
