from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True)
 for w in [360,390,768,1440]:
  p=b.new_page(viewport={'width':w,'height':860})
  errs=[]
  p.on('pageerror',lambda e:errs.append(str(e)))
  p.goto('http://127.0.0.1:4173')
  p.wait_for_selector('.tile',timeout=3000)
  def check():
   assert p.evaluate('document.body.scrollWidth<=innerWidth')
   assert not errs,errs
  check()
  assert p.locator('.tile').count()==8
  p.locator('input').fill('meal')
  assert p.locator('.tile').count()==1
  p.locator('.tile').click()
  p.locator('[data-j="1"]').check()
  assert '70%' in p.locator('#meter').inner_text()
  check()
  p.locator('textarea').fill('Rủ nhau đi ăn <b>ngay</b>')
  p.locator('form button').click()
  p.wait_for_selector('article')
  check()
  p.reload()
  assert '<b>' in p.locator('.lead').inner_text()
  p.locator('#theme').click()
  p.locator('nav a').last.click()
  p.wait_for_selector('.tile')
  assert p.locator('.tile').count()==4
  assert 'Universe' not in p.locator('#view').inner_text()
  check()
  p.locator('nav a').first.click()
  p.locator('.tile').nth(1).click()
  assert p.locator('[data-j="1"]').is_checked()
  print(w,'OK')
  p.close()
 b.close()
