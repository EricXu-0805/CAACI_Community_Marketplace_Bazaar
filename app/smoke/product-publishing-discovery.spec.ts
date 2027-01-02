import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { supabaseRefForBuild } from './supabase-ref'
import { CAMPUS_LOCATION_TERMS, matchesListingLocation } from '../src/utils/listingLocation'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'
const auditTheme = process.env.PRODUCT_AUDIT_THEME === 'dark' ? 'dark' : 'light'
test.use({ browserName: process.env.PRODUCT_AUDIT_BROWSER === 'chromium' ? 'chromium' : 'webkit', colorScheme: auditTheme })
const UID='11111111-1111-4111-8111-111111111111', REF=supabaseRefForBuild()
const profile={id:UID,nickname:'Demo student',avatar_url:null,bio:'',tos_version:CURRENT_CONSENT_VERSION,suspension_level:0,suspended_until:null,is_illini_verified:true,location:'UIUC'}
const png=Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c636000000200010005fe02fea70000000049454e44ae426082','hex')
const photos=['front','back'].map(n=>`https://${REF}.supabase.co/storage/v1/object/public/item-images/items/${UID}/${n}.png`)
const dims=[{w:640,h:480},{w:480,h:640}]
const coverPhoto=readFileSync('src/static/banner-welcome.png')
const base={id:'22222222-2222-4222-8222-000000000001',user_id:UID,title:'Desk lamp warm white',description:'Adjustable desk lamp. Pickup after class.',title_i18n:{en:'Desk lamp warm white'},description_i18n:null,source_lang:'en',price:25,category:'electronics',condition:'good',status:'active',listing_type:'sell',location:'Illini Union',images:photos,image_dimensions:dims,location_verified:false,created_at:'2026-09-05T10:00:00Z',updated_at:'2026-09-05T10:00:00Z',view_count:0,favorite_count:0,negotiable:false,profile}

test('pickup directions survive detail and edit preview', async ({page}) => {
 await fixture(page,{location:'Illini Union north entrance after 5pm'})
 await page.goto(`/#/pages/detail/index?id=${base.id}`)
 await expect(page.locator('.tag-loc')).toContainText('Illini Union north entrance after 5pm')
 await expect(page.locator('.safe-badge')).toHaveCount(0)
 await page.goto(`/#/pages/publish/edit?id=${base.id}`)
 await page.getByRole('button',{name:'Preview listing',exact:true}).click()
 await expect(page.locator('.preview-card')).toContainText('Illini Union north entrance after 5pm')
 await expect(page.locator('.preview-description')).toContainText('Adjustable desk lamp. Pickup after class.')
 await expect(page.locator('.spot-chip').filter({hasText:'UGL'})).toHaveCount(0)
})

for (const [surface,route,button] of [
 ['new listing','/#/pages/publish/index','Add Photo'],
 ['edit listing',`/#/pages/publish/edit?id=${base.id}`,'Add Photo'],
 ['profile','/#/pages/profile/edit','Change Photo'],
] as const) {
 for (const failure of ['cancel','auth deny','system error']) test(`photo picker ${surface}: ${failure} preserves form and reports only real failures`, async ({page}) => {
  const requests=await fixture(page); await page.goto(route)
  const pick=page.getByRole('button',{name:button,exact:true})
  await expect(pick).toBeVisible()
  const before=await page.locator('input,textarea').evaluateAll(els=>els.map(el=>(el as HTMLInputElement).value))
  await page.evaluate(failure=>{(window as any).uni.chooseImage=(options:any)=>options.fail({errMsg:`chooseImage:fail ${failure}`})},failure)
  await pick.click()
  const messageText=failure==='auth deny' ? 'Photo access was not allowed. Review the privacy prompt or photo permissions, then try again.' : 'Couldn’t open the photo library. Your draft is unchanged. Please try again.'
  // H5 mirrors toasts into a screen-reader region. Check that announcement
  // separately so two copies of the text cannot make the visual check ambiguous.
  const message=page.locator('.uni-simple-toast__text').filter({hasText:messageText})
  if(failure==='cancel') await expect(message).toHaveCount(0)
  else {
   await expect(page.locator('div[role="status"][aria-live="polite"]')).toHaveText(messageText)
   await expect(message).toBeVisible()
  }
  expect(await page.locator('input,textarea').evaluateAll(els=>els.map(el=>(el as HTMLInputElement).value))).toEqual(before)
  expect(requests.filter(req=>['POST','PATCH'].includes(req.method)&&req.url.pathname==='/rest/v1/items')).toHaveLength(0)
 })
}
async function fixture(page:Page, overrides:Record<string,unknown>={}){
 const requests:{url:URL;body:any;method:string}[]=[]
 const rows=[{...base,...overrides},{...base,id:'22222222-2222-4222-8222-000000000002',title:'Desk lamp free',price:0,images:[],location:'伊利尼学生中心'},{...base,id:'22222222-2222-4222-8222-000000000003',title:'Wanted desk lamp',price:0,images:[],listing_type:'wanted'}]
 await page.addInitScript(([ref,uid,theme])=>{localStorage.setItem('welcomed','1');localStorage.setItem('lang','en');localStorage.setItem('theme_pref',theme);const generation='product-publishing-discovery';localStorage.setItem(`sb-${ref}-auth-token`,JSON.stringify({tag:'caaci-auth-value-v2',generation,value:JSON.stringify({access_token:'stub',refresh_token:'stub',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user:{id:uid,email:'test@example.invalid',aud:'authenticated',role:'authenticated'}})}));localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`,JSON.stringify({v:2,mode:'allowed',generation}));},[REF,UID,auditTheme])
 await page.routeWebSocket(/supabase\.co/,s=>s.close())
 await page.route(url=>url.pathname.startsWith('/api/'),r=>r.fulfill({contentType:'application/json',body:'{"flagged":false,"categories":[]}'}))
 await page.route('**/*.supabase.co/**',async route=>{
  const req=route.request(),url=new URL(req.url()),body=req.postDataJSON();requests.push({url,body,method:req.method()})
  const send=(v:any)=>route.fulfill({contentType:'application/json',body:JSON.stringify(v)})
  if(url.pathname.startsWith('/storage'))return route.fulfill({contentType:'image/png',body:png})
  if(/\/(get_my_profile|get_public_profile)$/.test(url.pathname))return send(profile)
  if(url.pathname==='/rest/v1/profiles')return send(req.headers().accept?.includes('vnd.pgrst.object')?profile:[profile])
  if(url.pathname==='/rest/v1/items'){
   if(['POST','PATCH'].includes(req.method())){
    const saved={...base,...body,updated_at:'2026-09-05T11:00:00Z'}
    const index=rows.findIndex(row=>row.id===saved.id)
    if(index<0)rows.unshift(saved);else rows[index]=saved
    return send(saved)
   }
   let found=rows
   for(const field of ['id','user_id','category','condition','listing_type']){const v=url.searchParams.get(field);if(v?.startsWith('eq.'))found=found.filter(i=>String(i[field as keyof typeof base])===v.slice(3));if(v?.startsWith('neq.'))found=found.filter(i=>String(i[field as keyof typeof base])!==v.slice(4))}
   for(const v of url.searchParams.getAll('price'))if(v.startsWith('lte.'))found=found.filter(i=>i.price<=Number(v.slice(4)))
   const loc=url.searchParams.get('location');if(loc)found=found.filter(i=>i.location.toLowerCase().includes(loc.slice(6).replaceAll('%','').toLowerCase()))
   if(url.searchParams.getAll('or').some(v=>v.includes('location.ilike')))found=found.filter(i=>matchesListingLocation(i.location,'UIUC'))
   return send(req.headers().accept?.includes('vnd.pgrst.object')?found[0]??null:found)
  }
  if(/\/search_items_fuzzy(?:_v2)?$/.test(url.pathname))return send(rows.filter(i=>(!body.listing_type_in||i.listing_type===body.listing_type_in)&&(body.price_max_in==null||i.price<=body.price_max_in)))
  return send([])
 });return requests
}

for (const reloadBeforeRecovery of [false, true]) test(`publishing network recovery: a lost response recovers the committed listing (${reloadBeforeRecovery ? 'reload and retry' : 'immediate'})`, async ({ page }) => {
 await fixture(page)
 let committed:any=null, inserts=0, recoveryAvailable=!reloadBeforeRecovery
 await page.route('**/rest/v1/items?**', async route => {
  const req=route.request(),url=new URL(req.url())
  if(req.method()==='POST'){
   inserts++
   committed={...base,...req.postDataJSON()}
   return route.abort('connectionreset')
  }
  if(req.method()==='GET'&&committed&&url.searchParams.get('id')===`eq.${committed.id}`){
   if(!recoveryAvailable)return route.abort('connectionreset')
   return route.fulfill({contentType:'application/json',body:JSON.stringify(committed)})
  }
  return route.fallback()
 })
 await page.goto('/#/pages/publish/index')
 await page.getByRole('textbox',{name:'Title (required)',exact:true}).fill('Study chair available after class')
 await page.getByRole('spinbutton',{name:'Price',exact:true}).fill('25')
 await page.getByRole('button',{name:'Category',exact:true}).click();await page.getByRole('button',{name:'Furniture',exact:true}).click()
 await page.getByRole('button',{name:'Condition',exact:true}).click();await page.getByRole('button',{name:'Good',exact:true}).click()
 await page.getByRole('button',{name:'Post Item',exact:true}).click()
 if(reloadBeforeRecovery){
  await expect.poll(()=>inserts).toBe(1)
  await expect(page.getByRole('button',{name:'Post Item',exact:true})).toBeEnabled()
  await page.reload();await page.getByText('Keep',{exact:true}).click()
  recoveryAvailable=true
  await expect(page.getByRole('textbox',{name:'Title (required)',exact:true})).toHaveValue('Study chair available after class')
  await page.getByRole('button',{name:'Post Item',exact:true}).click()
 }
 await expect(page).toHaveURL(/pages\/detail\/index\?id=/)
 expect(inserts).toBe(1)
 await expect(page.getByRole('heading',{name:'Study chair available after class',exact:true})).toBeVisible()
})

test('publishing network recovery: a delayed commit survives a duplicate-title rejection on retry', async ({ page }) => {
 await fixture(page)
 let committed:any=null, inserts=0, recoveryReads=0
 await page.route('**/rest/v1/items?**', async route => {
  const req=route.request(),url=new URL(req.url())
  if(req.method()==='POST'){
   inserts++
   if(inserts===1){committed={...base,...req.postDataJSON()};return route.abort('connectionreset')}
   expect(req.postDataJSON().id).toBe(committed.id)
   // The original commit becomes visible after the pre-retry lookup. The
   // real title/rate-limit trigger can reject before the primary key runs.
   return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({code:'P0001',message:'duplicate_item'})})
  }
  if(req.method()==='GET'&&committed&&url.searchParams.get('id')===`eq.${committed.id}`){
   if(!url.searchParams.get('select')?.includes('profile:profiles')){
    expect(url.searchParams.get('user_id')).toBe(`eq.${UID}`)
    recoveryReads++
   }
   return route.fulfill({contentType:'application/json',body:JSON.stringify(inserts<2?null:committed)})
  }
  return route.fallback()
 })
 await page.goto('/#/pages/publish/index')
 await page.getByRole('textbox',{name:'Title (required)',exact:true}).fill('Study chair with a delayed response')
 await page.getByRole('spinbutton',{name:'Price',exact:true}).fill('25')
 await page.getByRole('button',{name:'Category',exact:true}).click();await page.getByRole('button',{name:'Furniture',exact:true}).click()
 await page.getByRole('button',{name:'Condition',exact:true}).click();await page.getByRole('button',{name:'Good',exact:true}).click()
 await page.getByRole('button',{name:'Post Item',exact:true}).click()
 await expect.poll(()=>inserts).toBe(1)
 await expect(page.getByRole('button',{name:'Post Item',exact:true})).toBeEnabled()
 await page.getByRole('button',{name:'Post Item',exact:true}).click()
 await expect(page).toHaveURL(/pages\/detail\/index\?id=/)
 expect(inserts).toBe(2)
 expect(recoveryReads).toBe(3)
 await expect(page.getByRole('heading',{name:'Study chair with a delayed response',exact:true})).toBeVisible()
})

test('publishing reload restores the latest edits and discarded drafts stay discarded', async ({ page }) => {
 await fixture(page);await page.goto('/#/pages/publish/index')
 const title=page.getByRole('textbox',{name:'Title (required)',exact:true})
 const price=page.getByRole('spinbutton',{name:'Price',exact:true})
 await title.fill('Fall sublease near campus');await price.fill('700')
 await page.locator('.image-tip').click()
 await page.getByRole('button',{name:'Home',exact:true}).click()
 await page.getByText('Save',{exact:true}).click()
 await page.getByRole('button',{name:'Post',exact:true}).click()
 await page.getByText('Keep',{exact:true}).click()
 await expect(title).toHaveValue('Fall sublease near campus')
 await title.fill('Updated rent and move-in dates after class');await price.fill('650')
 await page.reload()
 await page.getByText('Keep',{exact:true}).click()
 await expect(title).toHaveValue('Updated rent and move-in dates after class')
 await expect(price).toHaveValue('650')
 await page.locator('.image-tip').click()
 await page.getByRole('button',{name:'Home',exact:true}).click()
 await page.getByText('Drop',{exact:true}).click()
 await page.getByRole('button',{name:'Post',exact:true}).click()
 await expect(title).toHaveValue('')
 await page.reload()
 await expect(title).toHaveValue('')
 await expect(page.getByText('Restore draft?',{exact:true})).toHaveCount(0)
})
for(const [name,width,height] of [['mac',1440,900],['ipad',820,1180],['phone',390,844],['small-phone',360,800]] as const){
 test(`${name}: publishing preview distinguishes missing price, free and wanted`,async({page})=>{
  await page.setViewportSize({width,height});const requests=await fixture(page);await page.goto('/#/pages/publish/index')
  await page.getByRole('button',{name:'Preview listing',exact:true}).click();await expect(page.locator('.preview-card')).toContainText('Add a price')
  await page.getByRole('textbox',{name:'Title (required)',exact:true}).fill('Desk lamp for a small dorm room')
  await page.getByRole('spinbutton',{name:'Price',exact:true}).fill('0')
  await page.getByRole('button',{name:'Category',exact:true}).click();await page.getByRole('button',{name:'Furniture',exact:true}).click()
  await expect(page.locator('.field-guidance')).toContainText('dimensions');await expect(page.locator('.preview-card')).toContainText('Free')
  await page.getByRole('textbox',{name:'Describe your item...',exact:true}).fill('Warm desk light, adjustable arm.\nSmall scratch on the base. Pickup after class.')
  await page.getByRole('spinbutton',{name:'Price',exact:true}).fill('25')
  await page.getByRole('button',{name:'OBO',exact:true}).click()
  await expect(page.locator('.preview-negotiable')).toContainText('OBO')
  await expect(page.locator('.preview-description')).toContainText('Small scratch on the base.')
  if(process.env.PRODUCT_AUDIT_CAPTURE){
   await page.locator('.preview-card').scrollIntoViewIfNeeded()
   await page.screenshot({path:`../output/playwright/platform-readiness-20260914/${name}-publish-preview-viewport.png`,fullPage:false})
  }
  await page.getByRole('spinbutton',{name:'Price',exact:true}).fill('0')
  await page.getByRole('button',{name:'Wanted',exact:true}).click();await expect(page.locator('.preview-card')).toContainText('Open budget')
  await expect(page.locator('.preview-negotiable')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Condition',exact:true})).toHaveCount(0);await expect(page.locator('.field-guidance')).toContainText('when you need it')
  expect(requests.filter(r=>r.url.searchParams.get('select')==='price')).toHaveLength(0)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true)
  if(process.env.PRODUCT_AUDIT_CAPTURE)await page.screenshot({path:`../output/product-experience-20260905/${name}-publish-preview.png`,fullPage:true})
 })
}
test('edit cover keeps dimensions aligned and makes no upload',async({page})=>{
 const requests=await fixture(page);await page.goto(`/#/pages/publish/edit?id=${base.id}`)
 await page.getByRole('button',{name:'Use photo 2 as cover',exact:true}).click();await page.getByRole('button',{name:'Preview listing',exact:true}).click()
 await expect(page.locator('.preview-cover img')).toHaveAttribute('src',photos[1])
 await page.getByRole('button',{name:'Save Changes',exact:true}).click()
 await expect.poll(()=>requests.filter(r=>r.method==='PATCH'&&r.url.pathname==='/rest/v1/items').length).toBe(1)
 const edit=requests.find(r=>r.method==='PATCH'&&r.url.pathname==='/rest/v1/items')!.body
 expect(edit.images).toEqual([photos[1],photos[0]]);expect(edit.image_dimensions).toEqual([dims[1],dims[0]])
 expect(requests.filter(r=>r.method==='POST'&&r.url.pathname.startsWith('/storage/'))).toHaveLength(0)
})
const say=(lang:'en'|'zh',key:string)=>((lang==='zh'?zh:en) as Record<string,string>)[key]
const listingRoute=`/#/pages/detail/index?id=${base.id}`,onListing=/pages\/detail\/index/,editTitle=(page:Page)=>page.locator('.title-input input')
// The editor opened the way a seller opens it, from the listing, so that Back leaves it.
const openEditor=(page:Page,lang:'en'|'zh')=>page.locator(`.fav-btn[aria-label="${say(lang,'profile.edit')}"]:visible`).click()
async function openEditorFromListing(page:Page,lang:'en'|'zh'){
 await fixture(page);if(lang==='zh')await page.addInitScript(()=>localStorage.setItem('lang','zh'))
 await page.goto(listingRoute);await openEditor(page,lang)
 await expect(editTitle(page)).toHaveValue(base.title)
 return editTitle(page)
}
for(const lang of ['en','zh'] as const){
 test(`leaving the listing editor asks before changes are dropped (${lang})`,async({page})=>{
  const title=await openEditorFromListing(page,lang),modal=page.locator('uni-modal')
  await title.fill('Desk lamp with a new bulb')
  await page.locator('.back-btn').click()
  await expect(modal.locator('.uni-modal__title')).toHaveText(say(lang,'edit.leaveTitle'))
  await modal.locator('.uni-modal__btn').filter({hasText:say(lang,'filter.cancel')}).click()
  await expect(modal).toBeHidden()
  await expect(page).toHaveURL(/pages\/publish\/edit/);await expect(title).toHaveValue('Desk lamp with a new bulb')
  await page.locator('.back-btn').click()
  await modal.locator('.uni-modal__btn').filter({hasText:say(lang,'edit.leave')}).click()
  await expect(page).toHaveURL(onListing)
  await openEditor(page,lang)
  await expect(editTitle(page)).toHaveValue(base.title)
 })
 test(`leaving the listing editor by browser Back opens it again with its changes (${lang})`,async({page})=>{
  const title=await openEditorFromListing(page,lang)
  await title.fill('Desk lamp with a new bulb')
  await page.goBack();await expect(page).toHaveURL(onListing)
  await openEditor(page,lang)
  await expect(editTitle(page)).toHaveValue('Desk lamp with a new bulb')
  await expect(page.locator('uni-toast')).toContainText(say(lang,'publish.draftRestored'))
 })
}
test.describe('the listing page after its editor saved',()=>{
 const changed={title:'Desk lamp with a new bulb',price:'30',description:'Adjustable desk lamp with a new warm bulb. Pickup after class.'}
 const listingReads=(requests:{url:URL;method:string}[],id=base.id)=>requests.filter(r=>r.method==='GET'&&r.url.pathname==='/rest/v1/items'&&r.url.searchParams.get('id')===`eq.${id}`&&!!r.url.searchParams.get('select')?.includes('profile:')).length
 const viewCounts=(requests:{url:URL}[])=>requests.filter(r=>r.url.pathname==='/rest/v1/rpc/increment_view_count').length
 const saveEdit=async(page:Page)=>{
  // The save bar stays hidden while a field has the focus on a phone.
  await page.locator('.image-tip').click();await page.getByRole('button',{name:'Save Changes',exact:true}).click()
 }
 test('shows what was saved at the same place without reading the listing again',async({page})=>{
  const requests=await fixture(page);await page.goto(listingRoute)
  await expect(page.locator('.info-card .title')).toHaveText(base.title)
  await page.evaluate(()=>window.scrollTo(0,160));await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThan(0)
  const scrolled=await page.evaluate(()=>window.scrollY)
  await openEditor(page,'en');await expect(editTitle(page)).toHaveValue(base.title)
  await editTitle(page).fill(changed.title)
  await page.getByRole('spinbutton',{name:'Price',exact:true}).fill(changed.price)
  await page.locator('.form-textarea textarea').fill(changed.description)
  await page.locator('.image-item .remove-btn').first().click();await expect(page.locator('.image-item')).toHaveCount(1)
  const reads=listingReads(requests),views=viewCounts(requests)
  expect(views).toBe(1)
  await saveEdit(page)
  await expect(page).toHaveURL(onListing)
  await expect(page.locator('.info-card .title')).toHaveText(changed.title)
  await expect(page.locator('.info-card .price')).toContainText(changed.price)
  await expect(page.locator('.desc-text')).toHaveText(changed.description)
  await expect(page.locator('.img-area .swiper-img img')).toHaveCount(1)
  await expect(page.locator('.img-area .swiper-img img')).toHaveAttribute('src',/\/back\.png/)
  expect(await page.evaluate(()=>window.scrollY)).toBe(scrolled)
  expect(listingReads(requests)).toBe(reads)
  expect(viewCounts(requests)).toBe(views)
 })
 test('a Save answered after browser Back still reaches the listing page',async({page})=>{
  await fixture(page)
  let saveOut=false,releaseSave!:()=>void
  const saveHeld=new Promise<void>(resolve=>{releaseSave=resolve})
  await page.route('**/rest/v1/items?**',async route=>{
   if(route.request().method()==='PATCH'){saveOut=true;await saveHeld}
   return route.fallback()
  })
  await page.goto(listingRoute);await openEditor(page,'en');await expect(editTitle(page)).toHaveValue(base.title)
  await editTitle(page).fill(changed.title)
  await saveEdit(page)
  await expect.poll(()=>saveOut).toBe(true)
  await page.goBack();await expect(page).toHaveURL(onListing)
  await expect(page.locator('.info-card .title')).toHaveText(base.title)
  const saved=page.waitForResponse(response=>response.request().method()==='PATCH'&&response.url().includes('/rest/v1/items'))
  releaseSave()
  await (await saved).finished()
  await expect(page.locator('.info-card .title')).toHaveText(changed.title)
 })
 test('leaving the editor without Save keeps the listing page as it was',async({page})=>{
  const requests=await fixture(page);await page.goto(listingRoute)
  await openEditor(page,'en');await expect(editTitle(page)).toHaveValue(base.title)
  await editTitle(page).fill(changed.title)
  const reads=listingReads(requests)
  await page.locator('.back-btn').click()
  await page.locator('uni-modal .uni-modal__btn').filter({hasText:say('en','edit.leave')}).click()
  await expect(page).toHaveURL(onListing)
  await expect(page.locator('.info-card .title')).toHaveText(base.title)
  expect(listingReads(requests)).toBe(reads)
  expect(requests.filter(r=>r.method==='PATCH'&&r.url.pathname==='/rest/v1/items')).toHaveLength(0)
 })
 test('a Save of another listing leaves the listing page below as it was',async({page})=>{
  const requests=await fixture(page),other='22222222-2222-4222-8222-000000000002'
  await page.goto(`/#/pages/detail/index?id=${other}`)
  await expect(page.locator('.page.text-only')).toBeVisible()
  const shown=await page.locator('.info-card .title').innerText()
  await page.evaluate(id=>(window as any).uni.navigateTo({url:`/pages/publish/edit?id=${id}`}),base.id)
  await expect(editTitle(page)).toHaveValue(base.title)
  await editTitle(page).fill(changed.title)
  await saveEdit(page)
  await expect(page).toHaveURL(new RegExp(`pages/detail/index\\?id=${other}`))
  expect(requests.filter(r=>r.method==='PATCH'&&r.url.pathname==='/rest/v1/items')).toHaveLength(1)
  await expect(page.locator('.info-card .title')).toHaveText(shown)
  await expect(page.locator('.page.text-only')).toBeVisible()
 })
 test('a sale confirmed while a Save was out stays on the listing page beside what was saved',async({page})=>{
  await fixture(page)
  let saveOut=false,releaseSave!:()=>void
  const saveHeld=new Promise<void>(resolve=>{releaseSave=resolve})
  await page.route('**/rest/v1/items?**',async route=>{
   if(route.request().method()==='PATCH'){saveOut=true;await saveHeld}
   return route.fallback()
  })
  // One accepted offer to sell to; the sale can then still be taken back.
  await page.route('**/rest/v1/rpc/get_item_sale_candidates',route=>route.fulfill({json:[{offer_id:'33333333-3333-4333-8333-000000000001',conversation_id:'33333333-3333-4333-8333-000000000002',counterparty_id:'33333333-3333-4333-8333-000000000003',counterparty_name:'Buyer',agreed_price:25,accepted_at:'2026-09-05T10:30:00Z'}]}))
  await page.route('**/rest/v1/rpc/mark_item_sold',route=>route.fulfill({json:{...base,status:'sold'}}))
  await page.route('**/rest/v1/rpc/undoable_item_sale',route=>route.fulfill({json:'2026-09-05T11:05:00.000001+00:00'}))
  await page.goto(listingRoute);await openEditor(page,'en');await expect(editTitle(page)).toHaveValue(base.title)
  await editTitle(page).fill(changed.title)
  await saveEdit(page)
  await expect.poll(()=>saveOut).toBe(true)
  await page.goBack();await expect(page).toHaveURL(onListing)
  const markSold=page.locator(`.chat-btn-confirm[aria-label="${say('en','profile.markSold')}"]:visible`)
  const undo=page.locator(`.fav-btn[aria-label="${say('en','profile.undoSold')}"]:visible`)
  await markSold.click()
  await page.locator('uni-modal .uni-modal__btn_primary').click()
  await expect(page.locator('.sold-overlay')).toBeVisible()
  await expect(undo).toBeVisible()
  const saved=page.waitForResponse(response=>response.request().method()==='PATCH'&&response.url().includes('/rest/v1/items'))
  releaseSave()
  await (await saved).finished()
  await expect(page.locator('.info-card .title')).toHaveText(changed.title)
  await expect(page.locator('.sold-overlay')).toBeVisible()
  await expect(undo).toBeVisible()
  await expect(markSold).toHaveCount(0)
 })
 // The photo shown stays after a Save, or becomes the new last one.
 const side=`https://${REF}.supabase.co/storage/v1/object/public/item-images/items/${UID}/side.png`
 const threePhotos={images:[...photos,side],image_dimensions:[...dims,{w:640,h:640}]}
 const counter=(page:Page)=>page.locator('.img-counter')
 // The photo shown is drawn, not left as a placeholder.
 const shownPhoto=(page:Page)=>page.locator('.img-area [aria-hidden="false"] .swiper-img img')
 const onThirdPhoto=async(page:Page)=>{
  await page.goto(listingRoute);await expect(counter(page)).toHaveText('1/3')
  // The arrows beside the photos stand from 768px; the gallery's own keys work at every width.
  await page.locator('.img-swiper').press('ArrowRight');await expect(counter(page)).toHaveText('2/3')
  await page.locator('.img-swiper').press('ArrowRight');await expect(counter(page)).toHaveText('3/3')
 }
 test('a photo added by a Save leaves the listing page on the photo it showed',async({page})=>{
  await fixture(page,threePhotos)
  await page.route('**/storage/v1/object/item-images/**',route=>route.request().method()==='POST'?route.fulfill({contentType:'application/json',body:'{"Key":"synthetic"}'}):route.fallback())
  await onThirdPhoto(page)
  await openEditor(page,'en');await expect(editTitle(page)).toHaveValue(base.title)
  const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Add Photo',exact:true}).click()
  await(await chooser).setFiles({name:'extra.png',mimeType:'image/png',buffer:coverPhoto})
  await expect(page.locator('.image-item')).toHaveCount(4)
  await saveEdit(page)
  await expect(page).toHaveURL(onListing)
  await expect(counter(page)).toHaveText('3/4')
  await expect(shownPhoto(page)).toHaveCount(1)
 })
 test('the first photo removed by a Save leaves the listing page on the new last photo',async({page})=>{
  await fixture(page,threePhotos)
  await onThirdPhoto(page)
  await openEditor(page,'en');await expect(editTitle(page)).toHaveValue(base.title)
  await page.locator('.image-item .remove-btn').first().click();await expect(page.locator('.image-item')).toHaveCount(2)
  await saveEdit(page)
  await expect(page).toHaveURL(onListing)
  await expect(counter(page)).toHaveText('2/2')
  await expect(shownPhoto(page)).toHaveCount(1)
 })
 test('the listing opened again starts at its first photo',async({page})=>{
  await fixture(page,threePhotos)
  await onThirdPhoto(page)
  await page.evaluate(id=>(window as any).uni.navigateTo({url:`/pages/detail/index?id=${id}`}),base.id)
  await expect(page.locator('.img-counter:visible')).toHaveText('1/3')
 })
})
test('leaving the listing editor by browser Back keeps a checked address and its receipt',async({page})=>{
 const requests=await fixture(page),token='33333333-3333-4333-8333-333333333333',now=Date.now()
 await page.route(url=>url.pathname==='/api/geocode',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({verification:{token,location:'Green Street, Champaign',checked_at:new Date(now).toISOString(),expires_at:new Date(now+600_000).toISOString()}})}))
 await page.goto(listingRoute);await openEditor(page,'en');await expect(editTitle(page)).toHaveValue(base.title)
 await page.evaluate(()=>{
  Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:async()=>({state:'granted'})}})
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(success:any)=>success({coords:{latitude:40.1106,longitude:-88.2272,accuracy:20},timestamp:Date.now()})}})
 })
 await page.getByRole('button',{name:'Detect current location',exact:true}).click()
 await expect(page.locator('.pickup-badge.checked')).toBeVisible()
 await page.goBack();await expect(page).toHaveURL(onListing)
 await openEditor(page,'en')
 await expect(page.getByRole('textbox',{name:'Location',exact:true})).toHaveValue('Green Street, Champaign')
 await expect(page.locator('.pickup-badge.checked')).toBeVisible()
 await page.getByRole('button',{name:'Save Changes',exact:true}).click()
 await expect.poll(()=>requests.filter(r=>r.method==='PATCH'&&r.url.pathname==='/rest/v1/items').length).toBe(1)
 expect(requests.find(r=>r.method==='PATCH'&&r.url.pathname==='/rest/v1/items')!.body.location_check_token).toBe(token)
})
test('the leave dialog closes with the listing editor left by browser Back, and the form is kept',async({page})=>{
 const title=await openEditorFromListing(page,'en')
 await title.fill('Desk lamp with a new bulb')
 await page.locator('.back-btn').click()
 await expect(page.locator('uni-modal .uni-modal__title')).toHaveText(say('en','edit.leaveTitle'))
 await page.goBack();await expect(page).toHaveURL(onListing)
 await expect(page.locator('.uni-modal')).toBeHidden()
 await openEditor(page,'en')
 await expect(editTitle(page)).toHaveValue('Desk lamp with a new bulb')
})
test('a listing saved after its editor was left by browser Back is not offered again as a kept form',async({page})=>{
 await fixture(page)
 let saveOut=false,holdReads=false,releaseSave!:()=>void,releaseReads!:()=>void
 const saveHeld=new Promise<void>(resolve=>{releaseSave=resolve}),readsHeld=new Promise<void>(resolve=>{releaseReads=resolve})
 // Registered after fixture(), so it runs first: the Save waits, and so do reads once asked to,
 // which then answer with the listing as it was before that Save.
 await page.route('**/rest/v1/items?**',async route=>{
  const request=route.request()
  if(request.method()==='PATCH'){saveOut=true;await saveHeld;return route.fallback()}
  if(request.method()==='GET'&&holdReads){await readsHeld;return route.fulfill({contentType:'application/json',body:JSON.stringify(request.headers().accept?.includes('vnd.pgrst.object')?base:[base])})}
  return route.fallback()
 })
 await page.goto(listingRoute);await openEditor(page,'en');await expect(editTitle(page)).toHaveValue(base.title)
 await editTitle(page).fill('Desk lamp with a new bulb')
 // The save bar stays hidden while a field has the focus on a phone.
 await page.locator('.image-tip').click();await page.getByRole('button',{name:'Save Changes',exact:true}).click()
 await expect.poll(()=>saveOut).toBe(true)
 await page.goBack();await expect(page).toHaveURL(onListing)
 holdReads=true
 await openEditor(page,'en')
 const saved=page.waitForResponse(response=>response.request().method()==='PATCH'&&response.url().includes('/rest/v1/items'))
 releaseSave()
 await (await saved).finished()
 releaseReads()
 await expect(editTitle(page)).toHaveValue(base.title)
})
for(const change of ['nothing','a change undone','a save'] as const)test(`leaving the listing editor after ${change} does not ask`,async({page})=>{
 // uni hands a field's value to the page at most once every 100 ms.
 if(change==='a change undone')await page.clock.install()
 const title=await openEditorFromListing(page,'en')
 if(change!=='nothing')await title.fill('Desk lamp with a new bulb')
 if(change==='a change undone'){await title.fill(base.title);await page.clock.runFor(100)}
 // The save bar stays hidden while a field has the focus on a phone.
 if(change==='a save'){await page.locator('.image-tip').click();await page.getByRole('button',{name:'Save Changes',exact:true}).click()}
 else await page.locator('.back-btn').click()
 await expect(page).toHaveURL(onListing)
 await expect(page.locator('uni-modal')).toBeHidden()
})
test('new listing can choose a cover without deleting other photos',async({page})=>{
 await fixture(page);await page.goto('/#/pages/publish/index');const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Add Photo',exact:true}).click()
 await(await chooser).setFiles([{name:'front.png',mimeType:'image/png',buffer:png},{name:'back.png',mimeType:'image/png',buffer:png}]);await expect(page.locator('.image-item')).toHaveCount(2)
 await expect(page.locator('.preview-image img')).toHaveCount(2)
 const sources=await page.locator('.preview-image img').evaluateAll(els=>els.map(el=>(el as HTMLImageElement).src))
 await page.getByRole('button',{name:'Use photo 2 as cover',exact:true}).click()
 await expect.poll(()=>page.locator('.preview-image img').evaluateAll(els=>els.map(el=>(el as HTMLImageElement).src))).toEqual([sources[1],sources[0]])
})

for(const [device,width,height] of [['phone',390,844],['ipad',820,1180]] as const){
 test(`${device}: publishing retry keeps a newly selected cover before durable draft photos`,async({page})=>{
  await page.setViewportSize({width,height});await fixture(page)
  const uploaded:string[]=[]
  const writes:any[]=[]
  await page.route('**/storage/v1/object/item-images/**',async route=>{
   if(route.request().method()!=='POST')return route.fallback()
   uploaded.push(route.request().url().replace('/object/','/object/public/'))
   return route.fulfill({contentType:'application/json',body:'{"Key":"synthetic"}'})
  })
  await page.route('**/rest/v1/items?**',async route=>{
   if(route.request().method()==='POST'){
    writes.push(route.request().postDataJSON())
    if(writes.length===1)return route.abort('connectionreset')
    return route.fulfill({contentType:'application/json',body:JSON.stringify({...base,...writes[1]})})
   }
   return route.fulfill({contentType:'application/json',body:JSON.stringify(writes.length>1?{...base,...writes[1]}:null)})
  })
  await page.goto('/#/pages/publish/index')
  await page.getByRole('textbox',{name:'Title (required)',exact:true}).fill('Desk for a small dorm room')
  await page.getByRole('spinbutton',{name:'Price',exact:true}).fill('75')
  await page.getByRole('button',{name:'Category',exact:true}).click();await page.getByRole('button',{name:'Furniture',exact:true}).click()
  await page.getByRole('button',{name:'Condition',exact:true}).click();await page.getByRole('button',{name:'Good',exact:true}).click()
  for(let attempt=0;attempt<2;attempt++){
   const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Add Photo',exact:true}).click()
   await(await chooser).setFiles({name:`cover-${attempt}.png`,mimeType:'image/png',buffer:coverPhoto})
   await expect(page.locator('.image-item')).toHaveCount(attempt+1)
   if(attempt===1)await page.getByRole('button',{name:'Use photo 2 as cover',exact:true}).click()
   await page.getByRole('button',{name:'Post Item',exact:true}).click()
   if(attempt===0)await expect(page.locator('.recovery-notice')).toBeVisible()
  }
  await expect(page).toHaveURL(/pages\/detail\/index/)
  expect(writes).toHaveLength(2)
  expect(writes[1].id).toBe(writes[0].id)
  expect(writes[1].images).toEqual([uploaded[1],uploaded[0]])
  expect(writes[1].image_dimensions).toEqual([{w:511,h:258},{w:0,h:0}])
  await expect.poll(()=>page.locator('.swiper-img img').first().getAttribute('src')).toContain(uploaded[1].split('/public/')[1])
 })
 for(const failFirst of [false,true])test(`${device}: new cover keeps its place among saved photos${failFirst?' after another upload fails':''}`,async({page})=>{
  await page.setViewportSize({width,height})
  const requests=await fixture(page)
  const uploaded:string[]=[]
  let attempts=0
  await page.route('**/storage/v1/object/item-images/**',async route=>{
   if(route.request().method()==='DELETE')return route.fulfill({contentType:'application/json',body:'[]'})
   if(route.request().method()!=='POST')return route.fallback()
   attempts++
   if(failFirst&&attempts===1)return route.fulfill({status:400,contentType:'application/json',body:'{"statusCode":"400","error":"InvalidRequest","message":"Synthetic upload failure"}'})
   uploaded.push(route.request().url().replace('/object/','/object/public/'))
   return route.fulfill({contentType:'application/json',body:'{"Key":"synthetic"}'})
  })
  await page.goto(`/#/pages/publish/edit?id=${base.id}`)
  const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Add Photo',exact:true}).click()
  await(await chooser).setFiles(['new-cover','new-back'].map(name=>({name:name+'.png',mimeType:'image/png',buffer:coverPhoto})))
  await expect(page.locator('.image-item')).toHaveCount(4)
  await page.getByRole('button',{name:'Use photo 3 as cover',exact:true}).click()
  await page.getByRole('button',{name:'Preview listing',exact:true}).click()
  await expect(page.locator('.preview-cover img')).toHaveAttribute('src',/^blob:/)
  await page.getByRole('button',{name:'Save Changes',exact:true}).click()
  await expect.poll(()=>requests.filter(r=>r.method==='PATCH').length).toBe(1)
  const edit=requests.find(r=>r.method==='PATCH')!.body
  expect(attempts).toBe(2)
  expect(edit.images).toEqual(failFirst?[...photos,uploaded[0]]:[uploaded[0],...photos,uploaded[1]])
  const newDim={w:511,h:258}
  expect(edit.image_dimensions).toEqual(failFirst?[...dims,newDim]:[newDim,...dims,newDim])
  if(failFirst)await expect(page.locator('uni-toast')).toContainText('1 of 2')
  await page.goto(`/#/pages/detail/index?id=${base.id}`)
  await expect.poll(()=>page.locator('.swiper-img img').first().getAttribute('src')).toContain(edit.images[0].split('/public/')[1])
 })
 for(const mode of ['create','edit'] as const)test(`${device}: ${mode} keeps the form stable during an upload and unlocks after failure`,async({page})=>{
  await page.setViewportSize({width,height})
  const requests=await fixture(page)
  let release!:()=>void,started=false
  const pending=new Promise<void>(resolve=>{release=resolve})
  await page.route('**/storage/v1/object/item-images/**',async route=>{
   if(route.request().method()==='DELETE')return route.fulfill({contentType:'application/json',body:'[]'})
   if(route.request().method()!=='POST')return route.fallback()
   started=true;await pending
   return route.fulfill({status:400,contentType:'application/json',body:'{"statusCode":"400","error":"InvalidRequest","message":"Synthetic upload failure"}'})
  })
  await page.goto(mode==='edit'?`/#/pages/publish/edit?id=${base.id}`:'/#/pages/publish/index')
  if(mode==='create'){
   await page.getByRole('textbox',{name:'Title (required)',exact:true}).fill('Desk for a small dorm room')
   await page.getByRole('spinbutton',{name:'Price',exact:true}).fill('75')
   await page.getByRole('button',{name:'Category',exact:true}).click();await page.getByRole('button',{name:'Furniture',exact:true}).click()
   await page.getByRole('button',{name:'Condition',exact:true}).click();await page.getByRole('button',{name:'Good',exact:true}).click()
  }
  const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Add Photo',exact:true}).click()
  await(await chooser).setFiles({name:'cover.png',mimeType:'image/png',buffer:coverPhoto})
  const price=page.getByRole('spinbutton',{name:'Price',exact:true})
  await page.getByRole('button',{name:mode==='edit'?'Save Changes':'Post Item',exact:true}).click()
  try{
   await expect.poll(()=>started).toBe(true)
   await expect(price).not.toBeEditable()
   await expect(page.getByRole('textbox',{name:'Title (required)',exact:true})).not.toBeEditable()
   await expect(page.getByRole('button',{name:'Add Photo',exact:true})).toBeDisabled()
   await expect(page.getByRole('button',{name:'Delete',exact:true}).first()).toBeDisabled()
   await expect(page.getByRole('button',{name:'Category',exact:true})).toBeDisabled()
  }finally{release()}
  await expect(price).toBeEditable()
  await price.fill('55');await page.locator('.image-tip').click()
  await expect(price).toHaveValue('55')
  expect(requests.filter(r=>['POST','PATCH'].includes(r.method)&&r.url.pathname==='/rest/v1/items')).toHaveLength(0)
  await expect(page.locator('.image-item')).toHaveCount(mode==='edit'?3:1)
 })
}
test('reopened photo drafts explain reattachment instead of showing broken thumbnails',async({page})=>{
 await fixture(page);await page.goto('/#/pages/publish/index')
 const title=page.getByRole('textbox',{name:'Title (required)',exact:true})
 await title.fill('Desk lamp with photos')
 const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Add Photo',exact:true}).click()
 await(await chooser).setFiles([{name:'front.png',mimeType:'image/png',buffer:png}])
 await expect(page.locator('.image-item')).toHaveCount(1)
 await page.reload();await page.getByText('Keep',{exact:true}).click()
 await expect(title).toHaveValue('Desk lamp with photos')
 await expect(page.locator('.image-item')).toHaveCount(0)
 await expect(page.locator('uni-toast')).toContainText('add your photos again')
})
test('zero ceiling reaches browse and search; ignored search sorts are not offered',async({page})=>{
 const requests=await fixture(page);await page.goto('/#/pages/index/index');await expect(page.locator('.waterfall .card').first()).toBeVisible()
 await page.getByRole('button',{name:'Open filters',exact:true}).click();await page.getByRole('spinbutton',{name:'Max',exact:true}).fill('0');await page.getByRole('button',{name:'Apply',exact:true}).click()
 await expect.poll(()=>requests.some(r=>r.url.searchParams.getAll('price').includes('lte.0'))).toBe(true);await expect(page.locator('.afb-chip-label').first()).toHaveText('$0–$0')
 await page.getByRole('button',{name:'Search',exact:true}).click();await page.getByRole('searchbox').fill('desk');await page.getByRole('searchbox').press('Enter')
 await expect.poll(()=>requests.some(r=>r.body?.price_max_in===0)).toBe(true)
 await page.getByRole('button',{name:'Open filters',exact:true}).click();await expect(page.locator('.search-sort-note')).toContainText('Most relevant');await expect(page.getByRole('button',{name:'Price ↑',exact:true})).toHaveCount(0)
})
test('campus filter is bilingual and wanted clears an impossible condition',async({page})=>{
 const requests=await fixture(page);await page.goto('/#/pages/index/index');await page.getByRole('button',{name:'Open filters',exact:true}).click();await page.getByRole('button',{name:'UIUC',exact:true}).click();await page.getByRole('button',{name:'Apply',exact:true}).click()
 await expect.poll(()=>requests.some(r=>r.url.searchParams.getAll('or').some(v=>v.includes('伊利尼学生中心')))).toBe(true)
 const campus=requests.find(r=>r.url.searchParams.getAll('or').some(v=>v.includes('伊利尼学生中心')))!
 for(const term of CAMPUS_LOCATION_TERMS)expect(campus.url.searchParams.get('or')).toContain(term)
 await expect(page.locator('.card-pickup-label').first()).toContainText('Illini Union')
 await page.getByRole('button',{name:'Open filters',exact:true}).click();await page.getByRole('button',{name:'Brand New',exact:true}).click();await page.getByRole('button',{name:'Apply',exact:true}).click()
 await expect(page.locator('.empty-title')).toContainText('No matches');await expect(page.locator('.empty-btn')).toContainText('Clear')
 await page.getByRole('tab',{name:'Wanted',exact:true}).click()
 await expect.poll(()=>requests.filter(r=>r.url.pathname==='/rest/v1/items').at(-1)?.url.searchParams.get('listing_type')).toBe('eq.wanted')
 expect(requests.filter(r=>r.url.pathname==='/rest/v1/items').at(-1)!.url.searchParams.has('condition')).toBe(false)
 await page.getByRole('button',{name:'Open filters',exact:true}).click();await expect(page.getByRole('button',{name:'Brand New',exact:true})).toHaveCount(0)
})

for (const [width,height] of [[390,844],[820,1180],[1440,900],[1440,1400]]) {
 test(`text-only detail at ${width}x${height} keeps title and description near the top`,async({page})=>{
  await page.setViewportSize({width,height});await fixture(page)
  await page.goto('/#/pages/detail/index?id=22222222-2222-4222-8222-000000000002')
  await expect(page.locator('.page.text-only')).toBeVisible()
  expect((await page.locator('.img-swiper').boundingBox())!.height).toBeLessThanOrEqual(130)
  expect((await page.locator('.info-card').boundingBox())!.y).toBeLessThan(170)
  await expect(page.getByRole('region',{name:'Preview image'})).toHaveCount(0)
 })
}

const housing={kind:'housing',available_from:'2026-09-15',available_to:'2026-12-31',price_unit:'month',room_type:'private'}
const ride={kind:'rideshare',origin:'Illini Union',destination:'Chicago ORD',departure_date:'2026-09-15',departure_time:'14:30',seats:3,price_unit:'person',time_zone:'America/Chicago'}
async function chooseDate(page:Page,label:string,date:string){
 const control=page.getByRole('button',{name:label,exact:true})
 const native=page.locator('uni-picker').filter({has:control}).locator('input[type="date"]')
 if(await native.count()){await native.fill(date);return date}
 await control.click()
 await page.locator('.uni-picker-toggle .uni-picker-action-confirm').click()
 return (await page.getByRole('button',{name:label,exact:true}).innerText()).trim()
}
for(const [name,width,height,mobile] of [['mac',1440,900,false],['ipad',820,1180,true],['phone',390,844,true]] as const){
 test.describe(`category details ${name}`,()=>{
  test.use({viewport:{width,height},isMobile:mobile,hasTouch:mobile,userAgent:mobile?'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15'})
  test('new housing validates, previews and sends explicit details',async({page})=>{
   await page.clock.setFixedTime(new Date('2026-09-15T17:00:00Z'))
   const requests=await fixture(page);await page.goto('/#/pages/publish/index')
   await page.getByRole('textbox',{name:'Title (required)',exact:true}).fill('Private room near campus')
   await page.getByRole('spinbutton',{name:'Price',exact:true}).fill('700')
   await page.getByRole('button',{name:'Category',exact:true}).click();await page.getByRole('button',{name:'Housing',exact:true}).click()
   await expect(page.getByRole('button',{name:'Condition',exact:true})).toHaveCount(0)
   await page.getByRole('button',{name:'Post Item',exact:true}).click()
   await expect(page.locator('.field-error')).toContainText('dates')
   expect(requests.filter(r=>r.method==='POST'&&r.url.pathname==='/rest/v1/items')).toHaveLength(0)
   const start=await chooseDate(page,'Available from','2026-09-15'),end=await chooseDate(page,'Available until','2026-12-31')
   await page.getByRole('button',{name:'Per month',exact:true}).press('Enter');await page.getByRole('button',{name:'Private room',exact:true}).click()
   await page.getByRole('button',{name:'Preview listing',exact:true}).click()
   await expect(page.locator('.preview-price')).toHaveText('$700/month');await expect(page.locator('.listing-details-summary')).toContainText(start)
   await page.getByRole('button',{name:'Post Item',exact:true}).click()
   await expect.poll(()=>requests.filter(r=>r.method==='POST'&&r.url.pathname==='/rest/v1/items').length).toBe(1)
   expect(requests.find(r=>r.method==='POST'&&r.url.pathname==='/rest/v1/items')!.body.listing_details).toEqual({...housing,available_from:start,available_to:end})
  })
  test('ride editing preserves route facts and rejects invalid seats',async({page})=>{
   const requests=await fixture(page,{category:'rideshare',price:35,listing_details:ride});await page.goto(`/#/pages/publish/edit?id=${base.id}`)
   await expect(page.getByRole('textbox',{name:'From',exact:true})).toHaveValue('Illini Union')
   await page.getByRole('button',{name:'Preview listing',exact:true}).click();await expect(page.locator('.preview-price')).toHaveText('$35/person')
   await expect(page.locator('.listing-details-summary')).toContainText('Chicago ORD')
   await page.getByRole('spinbutton',{name:'Available seats',exact:true}).fill('9');await page.getByRole('heading',{name:'Edit Item',exact:true}).click();await page.getByRole('button',{name:'Save Changes',exact:true}).click()
   await expect(page.locator('uni-toast')).toContainText('1');expect(requests.filter(r=>r.method==='PATCH')).toHaveLength(0)
   await page.getByRole('spinbutton',{name:'Available seats',exact:true}).fill('2');await page.getByRole('heading',{name:'Edit Item',exact:true}).click();await page.getByRole('button',{name:'Save Changes',exact:true}).click()
   await expect.poll(()=>requests.filter(r=>r.method==='PATCH').length).toBe(1)
   expect(requests.find(r=>r.method==='PATCH')!.body.listing_details).toEqual({...ride,seats:2})
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
  })
  test('legacy housing price edit never invents dates or a price unit',async({page})=>{
   const requests=await fixture(page,{category:'housing',price:700,listing_details:null});await page.goto(`/#/pages/publish/edit?id=${base.id}`)
   await expect(page.locator('.category-note')).toContainText('older listing')
   await page.getByRole('spinbutton',{name:'Price',exact:true}).fill('650');await page.getByRole('heading',{name:'Edit Item',exact:true}).click();await page.getByRole('button',{name:'Save Changes',exact:true}).click()
   await expect.poll(()=>requests.filter(r=>r.method==='PATCH').length).toBe(1);expect(requests.find(r=>r.method==='PATCH')!.body.listing_details).toBeNull()
  })
 test('sold rides keep a readable status and do not advertise available seats',async({page})=>{
   await fixture(page,{category:'rideshare',title:'Campus to Chicago ORD',title_i18n:null,price:35,status:'sold',images:[],listing_details:ride});await page.goto(`/#/pages/detail/index?id=${base.id}`)
   await expect(page.locator('.listing-details-summary')).toContainText('Seats: 3')
   await expect(page.locator('.listing-details-summary')).not.toContainText('Available seats')
   await expect(page.locator('.sold-stamp')).toHaveText('Sold')
   const colors=await page.locator('.sold-stamp').evaluate(el=>{const s=getComputedStyle(el);return {fg:s.color,bg:s.backgroundColor}})
   const rgba=(s:string)=>s.match(/[\d.]+/g)!.map(Number)
   const fg=rgba(colors.fg), bg=rgba(colors.bg), alpha=bg[3]??1
   // A white photo is the lightest possible backdrop; the stamp must still read.
   const backdrop=bg.slice(0,3).map(c=>c*alpha+255*(1-alpha))
   const luminance=(cs:number[])=>cs.slice(0,3).map(c=>{const v=c/255;return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4}).reduce((sum,c,i)=>sum+c*[0.2126,0.7152,0.0722][i],0)
   const a=luminance(fg),b=luminance(backdrop)
   expect((Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)).toBeGreaterThanOrEqual(4.5)
   if(process.env.PRODUCT_AUDIT_CAPTURE)await page.screenshot({path:`../output/release-candidate-20260905/${name}-sold-ride-${auditTheme}.png`,fullPage:true})
  })
  test('housing and ride details remain readable without horizontal overflow',async({page})=>{
   await fixture(page,{category:'rideshare',price:35,images:[],listing_details:ride});await page.goto(`/#/pages/detail/index?id=${base.id}`)
   await expect(page.locator('.listing-details-summary')).toContainText('Illini Union → Chicago ORD');await expect(page.locator('.price-row .price')).toContainText('/person')
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
   const box=await page.locator('.listing-details-summary').boundingBox();expect(box!.width).toBeGreaterThan(150)
   if(process.env.PRODUCT_AUDIT_CAPTURE)await page.screenshot({path:`../output/release-candidate-20260905/${name}-ride-detail-${auditTheme}.png`,fullPage:true})
  })
 })
}

test.describe('category search controls',()=>{
 test.use({viewport:{width:1440,height:900},isMobile:false,hasTouch:false})
 test('date and rent unit reach browse/search and clear on category change',async({page})=>{
  const requests=await fixture(page,{category:'housing',price:700,listing_details:housing});await page.goto('/#/pages/index/index')
  await page.getByRole('button',{name:'Housing',exact:true}).click()
  await page.getByRole('button',{name:'Open filters',exact:true}).click()
  const date=await chooseDate(page,'Date needed','2026-09-15')
  await page.getByRole('button',{name:'Per month',exact:true}).click();await page.getByRole('button',{name:'Apply',exact:true}).click()
  await expect.poll(()=>requests.some(r=>r.url.searchParams.get('listing_details->>available_from')===`lte.${date}`&&r.url.searchParams.get('listing_details->>price_unit')==='eq.month')).toBe(true)
  await page.getByRole('button',{name:'Search',exact:true}).click();await page.getByRole('searchbox').fill('room');await page.getByRole('searchbox').press('Enter')
  await expect.poll(()=>requests.some(r=>r.body?.detail_date_in===date&&r.body?.price_unit_in==='month')).toBe(true)
  await page.getByRole('button',{name:'Furniture',exact:true}).click()
  await expect.poll(()=>requests.filter(r=>r.url.pathname.endsWith('search_items_fuzzy_v2')).at(-1)?.body.category_in).toBe('furniture')
  const query=requests.filter(r=>r.url.pathname.endsWith('search_items_fuzzy_v2')).at(-1)!.body;expect(query.detail_date_in).toBeNull();expect(query.price_unit_in).toBeNull()
 })
})

// Real-device feedback: storage quota/policy failure must not prevent a valid
// listing from reaching the server, and an uncertain response must reuse its id.
test('publishing with unavailable draft storage keeps one id across retry', async ({ page }) => {
 await fixture(page)
 await page.addInitScript(() => {
  const original = Storage.prototype.setItem
  Storage.prototype.setItem = function (key, value) {
   if (key === 'publish_draft_v1') throw new DOMException('Quota exceeded', 'QuotaExceededError')
   return original.call(this, key, value)
  }
 })
 const writes: any[] = []
 let recovered = false
 await page.route('**/rest/v1/items?**', async route => {
  if (route.request().method() === 'POST') {
   writes.push(route.request().postDataJSON())
   return route.abort('connectionreset')
  }
  const url = new URL(route.request().url())
  if (writes.length && url.searchParams.get('id') === `eq.${writes[0].id}`) {
   if (!recovered) return route.abort('connectionreset')
   return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ...base, ...writes[0] }) })
  }
  return route.fallback()
 })
 await page.goto('/#/pages/publish/index')
 await page.getByRole('textbox', { name: 'Title (required)', exact: true }).fill('Study chair with a storage failure')
 await page.getByRole('spinbutton', { name: 'Price', exact: true }).fill('25')
 await page.getByRole('button', { name: 'Category', exact: true }).click()
 await page.getByRole('button', { name: 'Furniture', exact: true }).click()
 await page.getByRole('button', { name: 'Condition', exact: true }).click()
 await page.getByRole('button', { name: 'Good', exact: true }).click()
 await page.getByRole('button', { name: 'Post Item', exact: true }).click()
 await expect.poll(() => writes.length).toBe(1)
 await expect(page.locator('.draft-storage-notice')).toBeVisible()
 await expect(page.getByRole('button', { name: 'Post Item', exact: true })).toBeEnabled()
 await expect(page.getByRole('textbox', { name: 'Title (required)', exact: true })).toHaveValue('Study chair with a storage failure')
 recovered = true
 await page.getByRole('button', { name: 'Post Item', exact: true }).click()
 await expect(page).toHaveURL(/pages\/detail\/index\?id=/)
 expect(writes).toHaveLength(1)
})

test('denied location opens a working focused dialog and returns to the form without a page error', async ({ page }) => {
 await fixture(page)
 const errors:string[]=[]
 page.on('pageerror', error=>errors.push(error.message))
 await page.goto('/#/pages/publish/index')
 const locate=page.getByRole('button',{name:'Detect current location',exact:true})
 await expect(locate).toBeVisible()
 await page.evaluate(()=>{
  Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:async()=>({state:'denied'})}})
 })
 await locate.click()
 const dialog=page.getByRole('dialog',{name:'Location access needed'})
 await expect(dialog).toBeVisible()
 const dismiss=dialog.getByRole('button',{name:'Got it',exact:true})
 await expect(dismiss).toBeFocused()
 await page.keyboard.press('Tab')
 expect(errors).toEqual([])
 await expect(dismiss).toBeFocused()
 await page.keyboard.press('Escape')
 await expect(dialog).toHaveCount(0)
 await expect(locate).toBeFocused()
 expect(errors).toEqual([])
})

test('location result shows a detected area and becomes manual after editing', async ({ page }) => {
 await fixture(page)
 await page.route(url=>url.pathname==='/api/geocode',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({address:{road:'Green Street',city:'Champaign'},verification:null})}))
 await page.goto('/#/pages/publish/index')
 const locate=page.getByRole('button',{name:'Detect current location',exact:true})
 await expect(locate).toBeVisible()
 await page.evaluate(()=>{
  Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:async()=>({state:'granted'})}})
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(success:any)=>success({coords:{latitude:40.1106,longitude:-88.2272,accuracy:20},timestamp:Date.now()})}})
 })
 await locate.click()
 await expect(page.getByRole('textbox',{name:'Location',exact:true})).toHaveValue('Green Street, Champaign')
 await expect(page.locator('.location-result')).toContainText('Detected by your device')
 await expect(page.locator('.location-result')).not.toContainText('Street area checked')
 await page.getByRole('textbox',{name:'Location',exact:true}).fill('Library entrance')
 await expect(page.locator('.location-result')).toContainText('Entered manually')
 await expect(page.locator('.location-result')).not.toContainText('Detected by your device')
})

test('history supports right swipe and visible single-entry removal without deleting other history', async ({ page }) => {
 await fixture(page)
 await page.addInitScript(([uid,history])=>{
  if(!sessionStorage.getItem('history-fixture')){
   localStorage.setItem('account_private_storage_owner_v1',uid)
   localStorage.setItem('viewHistory',history)
   sessionStorage.setItem('history-fixture','1')
  }
 },[UID,JSON.stringify([base,{...base,id:'22222222-2222-4222-8222-000000000009',title:'Second viewed item',title_i18n:{en:'Second viewed item'}}])])
 await page.goto('/#/pages/history/index')
 await expect(page.locator('.swipe-row')).toHaveCount(2)
 const content=page.locator('.swipe-content').first()
 await content.dispatchEvent('touchstart',{touches:[{clientX:50,clientY:200}]})
 await content.dispatchEvent('touchmove',{touches:[{clientX:150,clientY:205}]})
 await content.dispatchEvent('touchend',{touches:[]})
 await expect(page.locator('.swipe-action.on-left')).toBeVisible()
 await page.locator('.swipe-action.on-left').click()
 await expect(page.locator('.swipe-row')).toHaveCount(1)
 await expect(page.locator('.swipe-row')).toContainText('Second viewed item')
 await page.reload()
 await expect(page.locator('.swipe-row')).toHaveCount(1)
 await expect(page.locator('.swipe-row')).toContainText('Second viewed item')
 await page.locator('.swipe-visible-action').click()
 await expect(page.locator('.swipe-row')).toHaveCount(0)
})

test('search submitted after Profile navigates to listing results rather than history back', async ({ page }) => {
 const requests=await fixture(page)
 await page.goto('/#/pages/profile/index')
 await expect(page.getByRole('heading',{name:'Profile',exact:true})).toBeVisible()
 await page.evaluate(()=>{(window as any).uni.navigateTo({url:'/pages/search/index'})})
 await page.locator('.search-field input').fill('desk')
 await page.locator('.search-field input').press('Enter')
 await expect(page).toHaveURL(/#\/(?:pages\/index\/index)?(?:\?.*)?$/)
 await expect.poll(()=>requests.some(r=>r.url.pathname.endsWith('/search_items_fuzzy_v2'))).toBe(true)
})

for(const [width,height] of [[390,844],[820,1180],[1440,900]]) test(`cover image stays large with a wide second photo at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height})
 await fixture(page,{image_dimensions:[{w:1200,h:1100},{w:2400,h:400}]})
 await page.goto(`/#/pages/detail/index?id=${base.id}`)
 await expect(page.locator('.img-swiper')).toBeVisible()
 await expect.poll(async()=>Math.round((await page.locator('.img-swiper').boundingBox())!.height)).toBeGreaterThan(280)
 await page.locator('.swiper-img').first().click()
 const viewer=page.getByRole('dialog',{name:'Preview image',exact:true})
 await expect(viewer).toBeVisible()
 const image=viewer.locator('img').first()
 await expect.poll(async()=>(await image.boundingBox())!.width).toBeGreaterThan(width*.8)
 await page.keyboard.press('Escape');await expect(viewer).toHaveCount(0)
})

test('discovery: hide, undo, reload and restore are reversible',async({page})=>{
 await fixture(page,{user_id:'33333333-3333-4333-8333-333333333333'})
 const hidden=new Set<string>()
 await page.route('**/rest/v1/hidden_items?**',async r=>{
  const req=r.request(),url=new URL(req.url())
  if(req.method()==='POST'){hidden.add(req.postDataJSON().item_id);return r.fulfill({json:{item_id:base.id}})}
  if(req.method()==='DELETE'){const id=url.searchParams.get('item_id')?.slice(3);if(id)hidden.delete(id);else hidden.clear()}
  return r.fulfill({json:[...hidden].map(item_id=>({item_id}))})
 })
 await page.route('**/rest/v1/rpc/browse_listing_ids',r=>r.fulfill({json:[base.id,'22222222-2222-4222-8222-000000000002'].filter(id=>!hidden.has(id)).map(id=>({id,reason:'recent'}))}))
 await page.goto('/#/')
 const card=page.locator('.card').filter({has:page.locator('.card-price',{hasText:/^\$25$/})})
 await expect(card).toBeVisible()
 await card.locator('.card-more').click();await page.locator('.uni-actionsheet__cell').filter({hasText:/^Not interested$/}).click()
 await expect(card).toHaveCount(0);await expect(page.locator('.discovery-undo')).toBeVisible();expect(hidden.size).toBe(1)
 await page.getByRole('button',{name:'Undo',exact:true}).click();await expect(card).toBeVisible();expect(hidden.size).toBe(0)
 await card.locator('.card-more').click();await page.locator('.uni-actionsheet__cell').filter({hasText:/^Not interested$/}).click()
 await expect.poll(()=>hidden.size).toBe(1)
 await page.reload();await expect(page.locator('.card-title')).toHaveCount(1);await expect(card).toHaveCount(0)
 await page.locator('.filter-btn:visible').click()
 await page.getByRole('button',{name:'Restore hidden items (1)',exact:true}).click()
 await page.locator('.uni-modal__btn_primary').click();await expect(card).toBeVisible();expect(hidden.size).toBe(0)
})

test('discovery: recommendation order stays fixed across pages without uploading full history',async({page})=>{
 await fixture(page)
 const rows=Array.from({length:25},(_,i)=>({...base,id:`44444444-4444-4444-8444-${String(i).padStart(12,'0')}`,title:`Suggestion ${i}`,title_i18n:null,images:[]}))
 const calls:any[]=[]
 await page.route('**/rest/v1/rpc/browse_listing_ids',r=>{calls.push(r.request().postDataJSON());return r.fulfill({json:rows.map(row=>({id:row.id,reason:'interest'}))})})
 await page.route('**/rest/v1/items?**',r=>{const ids=new URL(r.request().url()).searchParams.get('id');return ids?.startsWith('in.')?r.fulfill({json:rows.filter(row=>ids.includes(row.id))}):r.fallback()})
 await page.goto('/#/');await page.getByRole('button',{name:'For you',exact:true}).click()
 await expect(page.locator('.card-title')).toHaveCount(20);expect(calls).toHaveLength(1);expect(calls[0].categories_in).toEqual([])
 expect(Object.keys(calls[0]).some(key=>/history|latitude|longitude/.test(key))).toBe(false)
 await page.locator('.feed .uni-scroll-view').evaluateAll(els=>els.forEach(el=>{el.scrollTop=el.scrollHeight}))
 await expect(page.locator('.card-title')).toHaveCount(25);expect(calls).toHaveLength(1)
 await expect(page.getByRole('button',{name:'Browse all latest listings',exact:true})).toBeVisible()
 const titles=await page.locator('.card-title').allTextContents();expect(new Set(titles).size).toBe(titles.length)
})

test('discovery: only a listing from the last 30 days is called recently listed',async({page})=>{
 const now=new Date('2026-11-27T16:00:00Z'),daysAgo=(days:number)=>new Date(now.getTime()-days*86400000).toISOString()
 await page.clock.setFixedTime(now)
 await fixture(page)
 const picks=[{title:'Older recent pick',days:80,reason:'recent'},{title:'Newer recent pick',days:3,reason:'recent'},{title:'Older interest pick',days:80,reason:'interest'}]
 const rows=picks.map((pick,i)=>({...base,id:`55555555-5555-4555-8555-${String(i).padStart(12,'0')}`,title:pick.title,title_i18n:null,images:[],created_at:daysAgo(pick.days)}))
 await page.route('**/rest/v1/rpc/browse_listing_ids',r=>r.fulfill({json:rows.map((row,i)=>({id:row.id,reason:picks[i].reason}))}))
 await page.route('**/rest/v1/items?**',r=>{const ids=new URL(r.request().url()).searchParams.get('id');return ids?.startsWith('in.')?r.fulfill({json:rows.filter(row=>ids.includes(row.id))}):r.fallback()})
 await page.goto('/#/');await page.getByRole('button',{name:'For you',exact:true}).click()
 const reason=(title:string)=>page.locator('.card').filter({hasText:title}).locator('.discovery-reason')
 await expect(page.locator('.card-title')).toHaveCount(3)
 await expect(reason('Newer recent pick')).toHaveText(en['discovery.reason.recent'])
 await expect(reason('Older interest pick')).toHaveText(en['discovery.reason.interest'])
 await expect(reason('Older recent pick')).toHaveCount(0)
})

test('discovery: denied nearby location preserves area; manual choice works',async({page})=>{
 await fixture(page);await page.goto('/#/')
 await page.evaluate(()=>Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:async()=>({state:'denied'})}}))
 await page.getByRole('button',{name:'Nearby',exact:true}).click();await page.locator('.uni-actionsheet__cell').filter({hasText:/^Use current location$/}).click()
 const dialog=page.getByRole('dialog',{name:'Location access needed'});await expect(dialog).toBeVisible();await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0)
 await page.getByRole('button',{name:'Nearby',exact:true}).click();await page.locator('.uni-actionsheet__cell').filter({hasText:/^UIUC$/}).click()
 await expect(page.locator('.discovery-note')).toHaveText('Selected area · approximate match · UIUC');await expect(page.locator('.card-title')).toHaveCount(2)
})

test('history: failed durable deletion stays visible with retry feedback',async({page})=>{
 await fixture(page)
 await page.addInitScript(([uid,item])=>{localStorage.setItem('account_private_storage_owner_v1',uid);localStorage.setItem('viewHistory',item)},[UID,JSON.stringify([base])])
 await page.goto('/#/pages/history/index');await expect(page.locator('.item-row')).toHaveCount(1)
 await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='viewHistory')throw new DOMException('Quota exceeded','QuotaExceededError');return original.call(this,key,value)}})
 await page.getByRole('button',{name:'Remove from history',exact:true}).click()
 await expect(page.locator('.item-row')).toHaveCount(1);await expect(page.locator('.uni-simple-toast__text')).toContainText('Could not remove this history')
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('viewHistory')||'[]').length)).toBe(1)
})

for(const [width,height] of [[375,812],[390,844],[430,932],[768,1024],[1024,768],[1440,810]]) test(`feedback visual matrix ${width}px`,async({page})=>{
 await page.setViewportSize({width,height});await fixture(page,{profile:{...profile,nickname:'Xiaoyu Zhang',avg_rating:4,rating_count:7}})
 let renderedImage=false
 await page.route(url=>/\/storage\/v1\/(?:object|render\/image)\/public\/item-images\//.test(url.pathname),r=>{renderedImage=true;return r.fulfill({contentType:'image/png',body:coverPhoto})});await page.goto('/#/pages/index/index');await expect(page.locator('.card').first()).toHaveCSS('opacity','1')
 const bounds=await page.locator('.marketplace-actions').evaluate(el=>{
  const r=el.getBoundingClientRect();const prev=el.previousElementSibling?.getBoundingClientRect()
  return {left:r.left,right:r.right,top:r.top,previousBottom:prev?.bottom||0,scroll:el.scrollWidth,client:el.clientWidth}
 })
 expect(bounds.left).toBeGreaterThanOrEqual(0);expect(bounds.right).toBeLessThanOrEqual(width+1);expect(bounds.scroll).toBeLessThanOrEqual(bounds.client+1)
 if(width<768){
  const gap=await page.locator('.marketplace-actions').evaluate(el=>el.getBoundingClientRect().top-document.querySelector('.mobile-header')!.getBoundingClientRect().bottom)
  expect(gap).toBeGreaterThanOrEqual(0)
 }
 await expect(page.locator('.card').first().locator('.seller-nick')).toBeVisible()
 const targets=await page.locator('.card').first().locator('.card-save').boundingBox();expect(targets!.height).toBeGreaterThanOrEqual(44)
 // The listing card uses a native img; inspect the image itself.
 await expect.poll(()=>renderedImage).toBe(true)
 await expect.poll(()=>page.locator('img.card-img').first().evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(1)
 if(process.env.PRODUCT_AUDIT_CAPTURE)await page.screenshot({animations:'disabled',path:`../output/feedback-20260916/home-${width}-${auditTheme}.png`})
 await page.goto('/#/pages/profile/index');await expect(page.locator('.user-card')).toBeVisible();await expect(page.locator('.horz-card').first()).toBeVisible()
 if(process.env.PRODUCT_AUDIT_CAPTURE)await page.screenshot({animations:'disabled',path:`../output/feedback-20260916/profile-${width}-${auditTheme}.png`})
})

 test('discovery: a removed first candidate page does not strand later listings',async({page})=>{
  await fixture(page)
  const rows=Array.from({length:25},(_,i)=>({...base,id:`44444444-4444-4444-8444-${String(i).padStart(12,'0')}`,title:`Suggestion ${i}`,title_i18n:null,images:[]}))
  await page.route('**/rest/v1/rpc/browse_listing_ids',r=>r.fulfill({json:rows.map(row=>({id:row.id,reason:'interest'}))}))
  await page.route('**/rest/v1/items?**',r=>{const ids=new URL(r.request().url()).searchParams.get('id');return ids?.startsWith('in.')?r.fulfill({json:rows.slice(20).filter(row=>ids.includes(row.id))}):r.fallback()})
  await page.goto('/#/');await page.getByRole('button',{name:'For you',exact:true}).click()
  await expect(page.locator('.card-title')).toHaveCount(5)
  await expect(page.getByRole('button',{name:'Browse all latest listings',exact:true})).toBeVisible()
 })

test('saved-search sheet focuses its field, traps Tab and restores its opener without TypeError',async({page})=>{
 await fixture(page);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/#/pages/saved-searches/index')
 const opener=page.getByRole('button',{name:'Add saved search',exact:true});await opener.click()
 const sheet=page.getByRole('dialog',{name:'New Saved Search',exact:true});await expect(sheet).toBeVisible()
 await expect(sheet.getByRole('textbox',{name:'Keyword',exact:true})).toBeFocused()
 await page.keyboard.press('Shift+Tab');await page.keyboard.press('Tab')
 expect(await sheet.evaluate(el=>el.contains(document.activeElement))).toBe(true)
 await page.keyboard.press('Escape');await expect(sheet).toHaveCount(0);await expect(opener).toBeFocused();expect(errors).toEqual([])
})

test('partial browser NetworkInformation cannot interrupt startup and offline still gives feedback',async({page})=>{
 await fixture(page);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>Object.defineProperty(navigator,'connection',{configurable:true,value:{type:'unknown'}}))
 await page.goto('/#/');await expect(page.locator('.card').first()).toBeVisible()
 await page.evaluate(()=>window.dispatchEvent(new Event('offline')))
 await expect(page.locator('.uni-simple-toast__text')).toContainText(/network|connection|offline/i)
 expect(errors).toEqual([])
})


test('Save exits once even if durable draft writes fail, then restores latest visit draft',async({page})=>{
 await fixture(page)
 await page.addInitScript(()=>{const write=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='publish_draft_v1')throw new DOMException('Quota exceeded','QuotaExceededError');return write.call(this,key,value)}})
 await page.goto('/#/pages/publish/index')
 const title=page.getByRole('textbox',{name:'Title (required)',exact:true})
 await title.fill('Latest title kept during this visit');await page.locator('.image-tip').click()
 await page.getByRole('button',{name:'Home',exact:true}).click()
 await page.getByText('Save',{exact:true}).click()
 await expect(page).not.toHaveURL(/pages\/publish\/index/)
 await page.getByRole('button',{name:'Post',exact:true}).click()
 await page.getByText('Keep',{exact:true}).click()
 await expect(title).toHaveValue('Latest title kept during this visit')
 await expect(page.locator('.draft-storage-notice')).toBeVisible()
 await page.locator('.image-tip').click();await page.getByRole('button',{name:'Home',exact:true}).click()
 await page.getByText('Drop',{exact:true}).click()
 await page.getByRole('button',{name:'Post',exact:true}).click()
 await expect(title).toHaveValue('')
 await expect(page.getByText('Restore draft?',{exact:true})).toHaveCount(0)
})

async function observeDraftDecisions(page: Page, holdFirstDecision = false) {
 await page.evaluate(holdFirst => {
  const runtime = (window as any).uni
  const audit = (window as any).__draftDecisions = { callbacks: [] as any[], navigations: [] as string[] }
  const showModal = runtime.showModal
  runtime.showModal = (options: any) => {
   if (options.title !== 'Save draft?') return showModal(options)
   audit.callbacks.push(options.success)
   // Close the real dialog, but deliver its decision later to exercise stale callbacks.
   return showModal(holdFirst && audit.callbacks.length === 1 ? { ...options, success: () => {} } : options)
  }
  const switchTab = runtime.switchTab
  runtime.switchTab = (options: any) => switchTab({ ...options, success: (result: any) => {
   audit.navigations.push(options.url)
   options.success?.(result)
  } })
 }, holdFirstDecision)
}

async function publishVisibility(page: Page, state: 'hidden' | 'visible') {
 await page.evaluate(value => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value })
  Object.defineProperty(document, 'hidden', { configurable: true, value: value === 'hidden' })
  document.dispatchEvent(new Event('visibilitychange'))
 }, state)
}

for (const quotaBlocked of [false, true]) test(`draft decision: one Save survives background/resume with ${quotaBlocked ? 'quota-blocked' : 'working'} storage`, async ({ page }) => {
 await fixture(page)
 if (quotaBlocked) await page.addInitScript(() => {
  const write = Storage.prototype.setItem
  Storage.prototype.setItem = function(key, value) {
   if (key === 'publish_draft_v1') throw new DOMException('Quota exceeded', 'QuotaExceededError')
   return write.call(this, key, value)
  }
 })
 await page.goto('/#/pages/publish/index')
 const title = page.getByRole('textbox', { name: 'Title (required)', exact: true })
 await title.fill('Draft kept across a phone interruption')
 await page.locator('.image-tip').click()
 await observeDraftDecisions(page)
 await page.getByRole('button', { name: 'Home', exact: true }).click()
 await expect(page.getByText('Save draft?', { exact: true })).toBeVisible()
 await publishVisibility(page, 'hidden')
 await expect(title).toHaveCount(0)
 await publishVisibility(page, 'visible')
 await expect(title).toHaveValue('Draft kept across a phone interruption')
 await page.getByText('Save', { exact: true }).click()
 await expect(page).toHaveURL(/#\/(?:pages\/index\/index)?$/)
 await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
 expect(await page.evaluate(() => {
  const audit = (window as any).__draftDecisions
  return { prompts: audit.callbacks.length, navigations: audit.navigations }
 })).toEqual({ prompts: 1, navigations: ['/pages/index/index'] })
 await page.getByRole('button', { name: 'Post', exact: true }).click()
 await page.getByText('Keep', { exact: true }).click()
 await expect(title).toHaveValue('Draft kept across a phone interruption')
 await expect(page.locator('.draft-storage-notice')).toHaveCount(quotaBlocked ? 1 : 0)
})

test('draft decision: departure and return reject the old Save without consuming a newer dialog', async ({ page }) => {
 await fixture(page)
 await page.goto('/#/pages/publish/index')
 const title = page.getByRole('textbox', { name: 'Title (required)', exact: true })
 await title.fill('Draft before an actual page departure')
 await page.locator('.image-tip').click()
 await observeDraftDecisions(page, true)
 await page.getByRole('button', { name: 'Home', exact: true }).click()
 await page.getByText('Save', { exact: true }).click()
 await page.evaluate(id => (window as any).uni.navigateTo({ url: `/pages/detail/index?id=${id}` }), base.id)
 await expect(page).toHaveURL(/pages\/detail\/index/)
 await expect(page.getByRole('heading', { name: base.title, exact: true })).toBeVisible()
 await page.evaluate(() => (window as any).__draftDecisions.callbacks[0]({ confirm: true, cancel: false }))
 await expect(page).toHaveURL(/pages\/detail\/index/)
 await page.evaluate(() => (window as any).uni.switchTab({ url: '/pages/publish/index' }))
 await expect(title).toHaveValue('Draft before an actual page departure')
 await page.getByRole('button', { name: 'Profile', exact: true }).click()
 await expect(page.getByText('Save draft?', { exact: true })).toBeVisible()
 // The first page visit's callback must not clear this visit's destination or lock.
 await page.evaluate(() => (window as any).__draftDecisions.callbacks[0]({ confirm: true, cancel: false }))
 await expect(title).toHaveValue('Draft before an actual page departure')
 await page.getByText('Save', { exact: true }).click()
 await expect(page).toHaveURL(/pages\/profile\/index/)
 expect(await page.evaluate(() => (window as any).__draftDecisions.navigations)).toEqual(['/pages/publish/index', '/pages/profile/index'])
})

test('draft decision: sign-out rejects an old Save and cannot restore the previous account draft', async ({ page }) => {
 await fixture(page)
 await page.goto('/#/pages/publish/index')
 await page.getByRole('textbox', { name: 'Title (required)', exact: true }).fill('Private draft from the signed-out account')
 await page.locator('.image-tip').click()
 await observeDraftDecisions(page, true)
 await page.getByRole('button', { name: 'Home', exact: true }).click()
 await page.getByText('Save', { exact: true }).click()
 await page.evaluate(async () => {
  const modulePath = '/src/composables/useAuth.ts'
  const { useAuth } = await import(modulePath)
  await useAuth().signOut({ redirect: false })
 })
 await expect(page).toHaveURL(/pages\/login\/index/)
 await page.evaluate(() => (window as any).__draftDecisions.callbacks[0]({ confirm: true, cancel: false }))
 await expect(page).toHaveURL(/pages\/login\/index/)
 expect(await page.evaluate(() => (window as any).__draftDecisions.navigations)).toEqual([])
 expect(await page.evaluate(() => (window as any).uni.getStorageSync('publish_draft_v1'))).toBeFalsy()
})
test.describe('a listing description that is cut',()=>{
 const zhText='\u53f0\u706f\u53ef\u8c03\u4eae\u5ea6'.repeat(15)
 const enLong='Adjustable desk lamp with three brightness levels, a warm white bulb and a steady base that fits a small desk. '.repeat(3).trim()
 const fits='Adjustable desk lamp with a warm white bulb, a steady base and a long cable. Pickup after class at the Illini Union, 5pm'
 const description=(page:Page)=>page.locator('.desc-text')
 // Whether the last character of the description lies inside what is painted.
 const endShown=(page:Page)=>description(page).evaluate(el=>{
  const box=el.getBoundingClientRect(),walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
  let last:Text|null=null
  while(walker.nextNode())if((walker.currentNode as Text).length)last=walker.currentNode as Text
  if(!last)return false
  const range=document.createRange();range.setStart(last,last.length-1);range.setEnd(last,last.length)
  const end=range.getBoundingClientRect()
  return end.height>0&&end.bottom<=box.bottom+1
 })
 async function openListing(page:Page,lang:'en'|'zh',overrides:Record<string,unknown>){
  await fixture(page,overrides);if(lang==='zh')await page.addInitScript(()=>localStorage.setItem('lang','zh'))
  await page.goto(listingRoute);await expect(description(page)).toBeVisible()
 }
 test('90 Chinese characters on a phone can be read to their end',async({page})=>{
  await openListing(page,'zh',{description:zhText,description_i18n:null,source_lang:'zh'})
  expect(zhText).toHaveLength(90)
  const more=page.locator('.expand-btn');await expect(more).toHaveText(say('zh','detail.showMore'))
  expect(await endShown(page)).toBe(false)
  await more.click();await expect(more).toHaveText(say('zh','detail.showLess'))
  expect(await endShown(page)).toBe(true)
 })
 test('a short original with a long English version can be read to its end in English',async({page})=>{
  const short='\u53f0\u706f\u53ef\u8c03\u4eae\u5ea6'
  await openListing(page,'en',{description:short,description_i18n:{zh:short,en:enLong},source_lang:'zh'})
  await expect(description(page)).toHaveText(enLong)
  const more=page.locator('.expand-btn');await expect(more).toHaveText(say('en','detail.showMore'))
  await more.click();await expect(more).toHaveText(say('en','detail.showLess'))
  expect(await endShown(page)).toBe(true)
 })
 test('120 characters that fit on a wide screen have no button',async({page})=>{
  await page.setViewportSize({width:1280,height:800})
  await openListing(page,'en',{description:fits})
  expect(fits).toHaveLength(120)
  expect(await endShown(page)).toBe(true)
  await expect(page.locator('.expand-btn')).toHaveCount(0)
 })
 test('two lines have no button',async({page})=>{
  await openListing(page,'en',{description:'Adjustable desk lamp.\nPickup after class.'})
  expect(await endShown(page)).toBe(true)
  await expect(page.locator('.expand-btn')).toHaveCount(0)
 })
 test('Show more and then Show less by keyboard keep the focus on the same button',async({page})=>{
  await openListing(page,'en',{description:enLong})
  const more=page.locator('.expand-btn');await expect(more).toHaveText(say('en','detail.showMore'))
  await more.evaluate(el=>{el.setAttribute('data-probe','1');(el as HTMLElement).focus()})
  await page.keyboard.press('Enter');await expect(more).toHaveText(say('en','detail.showLess'))
  expect(await endShown(page)).toBe(true)
  expect(await page.evaluate(()=>document.activeElement?.getAttribute('data-probe'))).toBe('1')
  await page.keyboard.press('Enter');await expect(more).toHaveText(say('en','detail.showMore'))
  expect(await page.evaluate(()=>document.activeElement?.getAttribute('data-probe'))).toBe('1')
 })
 test('a description made long by a saved edit can be read to its end',async({page})=>{
  await openListing(page,'en',{})
  await expect(page.locator('.expand-btn')).toHaveCount(0)
  await openEditor(page,'en');await expect(editTitle(page)).toHaveValue(base.title)
  await page.locator('.form-textarea textarea').fill(enLong)
  // The save bar stays hidden while a field has the focus on a phone.
  await page.locator('.image-tip').click();await page.getByRole('button',{name:'Save Changes',exact:true}).click()
  await expect(page).toHaveURL(onListing);await expect(description(page)).toHaveText(enLong)
  const more=page.locator('.expand-btn');await expect(more).toHaveText(say('en','detail.showMore'))
  await more.click();await expect(more).toHaveText(say('en','detail.showLess'))
  expect(await endShown(page)).toBe(true)
 })
})
