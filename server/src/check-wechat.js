import fs from 'node:fs'
import dotenv from 'dotenv'
import {fileURLToPath} from 'node:url'
function config(name){
 const file=fileURLToPath(new URL(name,import.meta.url))
 return fs.existsSync(file)?dotenv.parse(fs.readFileSync(file)):{}
}
const client=JSON.parse(fs.readFileSync(new URL('../../client/src/manifest.json',import.meta.url),'utf8'))
const {WX_APP_ID,WX_APP_SECRET}={...config('../.env'),...process.env}
const {VITE_API_BASE}={...config('../../client/.env'),...config('../../client/.env.local'),...config('../../client/.env.production'),...config('../../client/.env.production.local'),...process.env}
const matched=!!WX_APP_ID&&WX_APP_ID===client['mp-weixin'].appid
const ready=!!WX_APP_SECRET?.trim()
let device=false
try{
 const url=new URL(VITE_API_BASE)
 device=url.protocol==='https:'&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&url.pathname.endsWith('/api/v1')&&!url.search&&!url.hash&&!url.username&&!url.password
}catch{}
console.log('前后端 AppID 一致：',matched?'是':'否')
console.log('服务端 AppSecret：',ready?'已填写（有效性需真实微信验证）':'待填写')
console.log('真机 API 基址：',device?'格式通过，域名与网络仍需验证':'未配置可用的 HTTPS 基址')
if(!matched||!ready||!device)process.exitCode=1
