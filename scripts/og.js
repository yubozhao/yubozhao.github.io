const {chromium}=require('/opt/npm-tools/node_modules/playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1200,height:630},deviceScaleFactor:+(process.env.DSF||2)});
await p.goto('http://localhost:8765/d/46-Regatta.html');await p.waitForTimeout(800);await p.addStyleTag({content:'.bar button,#phase,.rail,.city{display:none!important}'});
await p.evaluate(()=>{const f=race.setT;race.setT=v=>f(window.FT!=null?window.FT:v);});
for(const T of process.argv.slice(2)){await p.evaluate(T=>{window.FT=race.round+ +T},T);await p.mouse.move(600,200);await p.waitForTimeout(9000);await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:'shots/og'+(process.env.DSF||2)+'_'+T+'.png'});}
await b.close();})();
