// Temporary, phone-only debug relay. No changes to the API listener.
import http from 'node:http'
import os from 'node:os'
import {isIPv4} from 'node:net'
const [host,phone]=process.argv.slice(2)
if(![host,phone].every(isIPv4)||!host.startsWith('192.168.')||
   !phone.startsWith(host.slice(0,host.lastIndexOf('.')+1))||phone===host)throw Error('Invalid hotspot addresses')
const server=http.createServer((req,res)=>{
  if(req.socket.remoteAddress!==phone || !/^\/(health$|api\/v1\/)/.test(req.url)){
    res.writeHead(403).end()
    return
  }
  const upstream=http.request({hostname:'127.0.0.1',port:3000,path:req.url,method:req.method,
    headers:{...req.headers,host:'127.0.0.1:3000',connection:'close'},timeout:15000},r=>{
    res.writeHead(r.statusCode,r.headers)
    r.pipe(res)
  })
  upstream.on('timeout',()=>upstream.destroy())
  upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end()})
  req.pipe(upstream)
})
function stop(){server.close();server.closeAllConnections();process.exit(0)}
setInterval(()=>{if(!os.networkInterfaces().WLAN?.some(i=>i.address===host))stop()},5000).unref()
setTimeout(stop,30*60*1000).unref()
server.listen(3001,host,()=>console.log('Debug relay ready'))
