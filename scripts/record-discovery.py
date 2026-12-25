from pathlib import Path
from playwright.sync_api import sync_playwright
import subprocess
import sys

def finish_clip(source, target, ffmpeg):
    # Locate the first frame whose title matches the settled demo. Skip startup and page navigation.
    small = subprocess.check_output([ffmpeg, '-v', 'error', '-i', str(source), '-vf',
        'fps=10,crop=310:170:0:160,scale=62:34', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'])
    frame_size = 62 * 34
    frames = [small[i:i+frame_size] for i in range(0, len(small), frame_size)]
    sample = frames[50]
    def difference(frame):
        return sum(abs(a-b) for a,b in zip(frame, sample)) / frame_size
    start = next(i for i, frame in enumerate(frames) if difference(frame) < 5.0) / 10 + .16
    print(target, start, flush=True)
    subprocess.run([ffmpeg, '-v','error','-y','-ss',str(start),'-i',str(source),'-an','-c:v','libvpx-vp9',
        '-row-mt','1','-threads','3','-speed','4','-crf','28','-b:v','0','-pix_fmt','yuv420p',str(target)],check=True)

from urllib.parse import urlparse
root=Path(sys.argv[1])
base='https://thanhlampro1012.github.io/DevOrbit/'
out=Path('apps/public/clips')
out.mkdir(parents=True,exist_ok=True)
shots=Path('dist/capture')
shots.mkdir(parents=True,exist_ok=True)
guides={
 'night-bus-express':['80 km qua màn sương đêm','Đèo Bão Tuyết và cầu gãy','Biểu tượng Night Bus Express'],
 'voice-studio':['Chín gương mặt, chín giọng','Hát và nhìn nốt của mình','Tiếng động trên phím số'],
 'desktop-pet':['Phòng riêng của bé','Ngồi cạnh lúc bạn tập trung','Sắm đồ bằng xu'],
 'motion-control-studio':['Bàn tay thành bóng trên tường','Tập từng động tác','Bắt đom đóm trong 30 giây'],
 'celestia-lab':['Hố đen Gargantua bẻ cong ánh sáng','Hệ mặt trời chạy bằng lực hấp dẫn','Hai thiên hà gặp nhau theo thời gian'],
 'inkalive':['Vẽ khủng long rồi trèo lưng chạy','Chín cây bút, mỗi màu một cơ chế','Xe vẽ tay tự lăn bánh qua dốc'],
 'tiem-an-dem-hem-nho':['Nghe khách quen kể chuyện đêm khuya','Canh lửa nấu ramen và nướng xiên','Mở quán hẻm nhỏ, đón khách về khuya']
}
def serve(r):
    if not r.request.url.startswith(base): return r.abort()
    f=root/urlparse(r.request.url).path.removeprefix('/DevOrbit/')
    if f.is_dir(): f=f/'index.html'
    if f.is_file(): r.fulfill(path=f)
    else: r.abort()

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='msedge')
    for slug in sys.argv[3:] or ['piewheel','happy-meal','studyos',*guides]:
        ctx=b.new_context(viewport={'width':960,'height':540},color_scheme='dark',
            **({} if slug in guides else {'record_video_dir':'dist/capture','record_video_size':{'width':960,'height':540}}))
        p=ctx.new_page()
        p.route('**/*',serve)
        p.set_default_timeout(5000)
        p.goto(base+('p/'+slug+'/' if slug in guides else 'labs/'))
        p.evaluate("""slug=>{
          const lab=document.getElementById(slug), main=document.createElement('main');
          const title=document.createElement('div'), caption=document.createElement('h2');
          const brand=document.createElement('p');brand.className='eyebrow';
          brand.textContent=lab?'DEVORBIT    /    MÔ PHỎNG':slug==='night-bus-express'?'DEVORBIT    /    ẢNH BÌA':'DEVORBIT    /    ẢNH GIAO DIỆN';
          const name=document.createElement('h1');name.textContent=(lab?.querySelector('h2') || document.querySelector('h1')).textContent;
          caption.id='caption';title.append(brand,name,caption);
          const stage=lab?.querySelector('.lab-stage') || document.createElement('img');
          stage.id='stage';
          main.append(title,stage);document.body.replaceChildren(main);

          // CSSOM dùng cho khung quay cục bộ.
          const sheet=new CSSStyleSheet();
          sheet.replaceSync('body{padding:0!important;background:#181f2d!important}body:after,body:before,html:before,html:after,h2:after{display:none!important}main{display:grid!important;grid-template-columns:310px 1fr;align-items:center;gap:24px;padding:0 32px!important;height:540px;margin:0!important;background:radial-gradient(ellipse at 90% 10%,#273e63,transparent 70%)}h1{font-size:43px;line-height:1.08;margin:15px 0 24px;color:#eef4ff}#caption{font-size:24px;line-height:1.4;color:#bddaff;opacity:1;transform:none}#stage{width:100%;height:470px;object-fit:contain;margin:0;border-radius:24px}button:focus{outline:3px solid #83befb}');
          document.adoptedStyleSheets=[sheet];
        }""",slug)
        def say(s): p.locator('#caption').evaluate('(el,text)=>el.textContent=text',s)
        def pause(ms=1200): p.wait_for_timeout(ms)
        if slug in guides:
            for i,s in enumerate(guides[slug],1):
                say(s)
                p.locator('#stage').evaluate('(el,url)=>{el.src=url;return el.decode()}',base+f'assets/screens/{slug}/{i:02}.jpg')
                pause(250)
                p.screenshot(path=shots/f'{slug}-{i}.png')
        elif slug=='piewheel':
            # Quay một thao tác thật trên bản Labs, vẽ dấu tay tại đúng tọa độ con trỏ.
            p.evaluate("""() => {
              const dot = document.createElement('div');
              dot.id='finger';
              document.body.append(dot);
              const sheet = document.adoptedStyleSheets[0];
              sheet.insertRule('#stage {--lab-ink:118,174,255; background:radial-gradient(#344965 1px,transparent 1px) center / 16px 16px,#101a29; border:1px solid #485e7c}');
              sheet.insertRule('#finger {position:fixed; z-index:9; width:28px; height:28px; margin:-14px; border-radius:50%; pointer-events:none; box-shadow:0 0 0 2px #fff,0 0 0 6px #559fff65; background:#5caaff60}');
              sheet.insertRule('#finger.held {background:#eff6ffbf; transform:scale(.72)}');
              sheet.insertRule('#stage .lab-save {display:none}');
              document.addEventListener('pointermove', e => {dot.style.left=e.clientX+'px';dot.style.top=e.clientY+'px'});
              document.addEventListener('pointerdown', () => dot.classList.add('held'));
              document.addEventListener('pointerup', () => dot.classList.remove('held'));
            }""")
            def move_to(selector):
                box=p.locator(selector).bounding_box()
                p.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2,steps=24)
            original=p.locator('#pie-out').text_content()
            say('Giữ ở tâm vòng');p.hover('.pie-hub');pause(1050)
            p.mouse.down();pause(750)
            say('Kéo lên để chọn Viết hoa');move_to('[data-command="0"]');pause(1250)
            say('Về tâm để bỏ chọn');move_to('.pie-hub');pause(1100)
            assert p.locator('#pie-out').text_content()==original
            say('Kéo lên lần nữa rồi thả');move_to('[data-command="0"]');pause(1100)
            p.mouse.up();pause(450)
            assert p.locator('#pie-out').text_content()==original.upper()
            say('Cả dòng đã viết hoa');p.mouse.move(855,260,steps=18);pause(2100)
        elif slug=='happy-meal':
            say('Chọn món trong tầm 35.000 đồng');pause(1400)
            p.click('#spin-meal');pause(3000)
            say('Thử đổi ngân sách lên 50.000 đồng');p.select_option('#meal-budget','50');pause(1800)
            say('Quay lại với nhiều lựa chọn hơn');p.click('#spin-meal');pause(4000)
        else:
            say('Bấm vào thẻ để lật');pause(1300)
            for i in range(3):
                p.click('#flashcard');say('Kiểm tra nghĩa của từ');pause(1650)
                say('Đã nhớ? Chuyển sang thẻ kế' if i<2 else 'Hoàn thành bộ thẻ')
                p.click('[data-rate="1"]');pause(1600)
        if slug in guides:
            # Ảnh tĩnh nối nhau: chụp từng khung rồi ghép, mỗi ảnh 3,5 giây, chuyển mờ 0,4 giây.
            ctx.close()
            ff=sys.argv[2] if len(sys.argv)>2 else 'ffmpeg'
            cmd=[ff,'-v','error','-y']
            for i in range(1,4): cmd+=['-loop','1','-framerate','24','-t','3.9','-i',str(shots/f'{slug}-{i}.png')]
            cmd+=['-filter_complex','[0]fps=24,settb=1/24[x];[1]fps=24,settb=1/24[y];[2]fps=24,settb=1/24[z];'
                '[x][y]xfade=duration=0.4:offset=3.5,settb=1/24[a];[a][z]xfade=duration=0.4:offset=7,format=yuv420p',
                '-c:v','libvpx-vp9','-row-mt','1','-threads','3','-speed','4','-crf','30','-b:v','0',str(out/(slug+'.webm'))]
            subprocess.run(cmd,check=True)
            print(slug,(out/(slug+'.webm')).stat().st_size)
            continue
        video=p.video
        ctx.close()
        finish_clip(video.path(),out/(slug+'.webm'),sys.argv[2] if len(sys.argv)>2 else 'ffmpeg')
        print(slug,(out/(slug+'.webm')).stat().st_size)
    b.close()
