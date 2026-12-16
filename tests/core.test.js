import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {projectPublic,cleanUrl,progress} from '../src/core.js';
import {build} from '../src/build.js';
const sample={name:'Tên <b>mẫu</b>',slug:'a-b',category:'Web',summary:'Mở thử',body:'Mẫu',features:['A'],state:'published',approved:true,sample:false,repo:'INTERNAL-ONLY',notes:'DO-NOT-SHIP'};
const accepted={state:'accepted',weight:2,evidence:'abc'};
test('chưa có phạm vi',()=>assert.equal(progress([]).percent,null));
test('trọng số, bỏ việc hủy',()=>assert.equal(progress([accepted,{weight:3,state:'todo'},{state:'cancelled',weight:10}]).percent,40));
test('thiếu bằng chứng',()=>assert.equal(progress([{...accepted,evidence:' '}]).percent,0));
test('trọng số sai',()=>assert.throws(()=>progress([{weight:-1}])));
test('không làm tròn thành hoàn tất',()=>assert.equal(progress([...Array(100).fill(accepted),{weight:1,state:'todo'}]).percent,99));
test('ẩn nháp, mẫu, đã gỡ và chưa duyệt',()=>assert.deepEqual(projectPublic([{state:'draft'},{state:'withdrawn'},{approved:false},{sample:true},{sample:undefined}].map(x=>({...sample,...x}))),[]));
test('chỉ lấy trường cho phép',()=>{const [p]=projectPublic([sample]);assert.ok(!('notes'in p)&&!('repo'in p))});
test('chặn slug trùng hoặc vượt đường dẫn',()=>{assert.throws(()=>projectPublic([sample,sample]));assert.throws(()=>projectPublic([{...sample,slug:'../abc'}]))});
test('chặn URL sai',()=>{for(const u of ['javascript:x','http://example.org','https://example.org.evil.test','https://a@example.org','https://example.org/?token=a'])assert.throws(()=>cleanUrl(u,['example.org']))});
test('không nhận HTML nhúng',()=>assert.throws(()=>projectPublic([{...sample,videoId:'<iframe>'}])));
test('cần nhãn tải',()=>assert.throws(()=>projectPublic([{...sample,download:'https://example.org/file'}],['example.org'])));
test('đóng gói sạch hai lần độc lập',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'devorbit-'));
 try{
 const input={allowedHosts:['example.org'],projects:[{...sample,demo:'https://example.org/app',videoId:'1234567890a',download:'https://example.org/file',downloadLabel:'Linux · 2.1'}, {...sample,slug:'draft',name:'PRIVATE_TITLE',state:'draft'}]};
 const path=join(dir,'out');
 assert.equal(await build(input,path),1);
 const html=await readFile(join(path,'p/a-b/index.html'),'utf8');
 assert.match(html,/&lt;b&gt;/);
 for(const v of ['Xem video demo','Dùng thử','Tải · Linux · 2.1'])assert.ok(html.includes(v));
 for(const file of await readdir(path,{recursive:true,withFileTypes:true})){
 if(file.isFile())assert.doesNotMatch(await readFile(join(file.parentPath,file.name),'utf8'),/INTERNAL-ONLY|PRIVATE_TITLE|DO-NOT-SHIP/);
 }
 await assert.rejects(build(input,path));
 assert.equal(await build({projects:[]},join(dir,'clean')),0);
 assert.deepEqual((await readdir(join(dir,'clean'))).sort(),['index.html','style.css']);
 }finally{await rm(dir,{recursive:true,force:true})}
});
