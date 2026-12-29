import {missions} from '../src/chapters.ts'
import fs from 'node:fs'
const source=fs.readFileSync('game/src/main.ts','utf8')
const lines={}
for(const [key,role] of Object.entries({intro:'nn',girl:'ii',doctor:'nn',forest:'ni',graves:'ni',lab:'ni',tape:'vi',release:'ni',broadcast:'nn'})){
 const s=key==='release'?'I heard the last':key==='broadcast'?'The relay sent':key+': ['
 const pair=source.slice(source.indexOf(s)-(key==='release'||key==='broadcast'?1:0)).match(/'([^'\n]*\|[^'\n]*)'/)[1]
 pair.split('|').forEach((line,i)=>lines[key+i]=[role[i],line.replace(/^\w+  \/  /,'')])
}
missions.forEach((m,n)=>lines['m'+n]=['n',m.story])
Object.assign(lines,{
 lift0:['n','The doors open. Something followed me.'],
 prelude:['n','I was twelve when they took Iris. Dad said the hospital burned. He lied.'],
 key:['n','This is her key. Ward A. Bed six.'],
 chart:['i','Remember our station? Ninety one point six. Play it at reception.'],
 log:['v','Transfer all nineteen subjects. Leave the receivers on.'],
 threat:['v','You brought her back to me.'],
 hiding:['i','Stay still. He can hear you breathe.'],
 lost:['v','Another voice for the collection.'],
 free:['n','At dawn, nineteen families woke to silence. For the first time, I could remember Iris laughing.'],
 trapped:['n','Every receiver in the valley plays my sister’s voice. Between her words, the doctor breathes.']
})
fs.writeFileSync('game/scripts/dialogue.json',JSON.stringify(lines,null,2))
