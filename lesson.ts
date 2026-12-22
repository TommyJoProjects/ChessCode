import {encode,decode,mapping} from './codec'
import {Chess} from 'chess.js'
const el=(id:string)=>document.getElementById(id)!
const input=el('text') as HTMLTextAreaElement
const slider=el('step') as HTMLInputElement
let out=encode("A"),i=0,after=false,reverse=false
function run(){
 try{
 const result=reverse?decode(input.value):encode(input.value)
 if(!result.steps.length)throw Error("Type some text to begin.")
 out=result;i=0;after=false;el('error').textContent="";el('work').hidden=false
 el('result').textContent=reverse?JSON.stringify(out.text):out.pgn.split(/\r?\n/).filter(x=>x&&!x.startsWith('[')).join(' ')
 slider.max=String(out.steps.length-1)
 render()
 }catch(e){el('error').textContent=String(e);el('work').hidden=true}
}
function render(){
 const s=out.steps[i],board=new Chess(s.before),{n,k,choices,excluded}=mapping(board)
 const offset=out.steps.slice(0,i).reduce((a,x)=>a+x.bits.length,0)
 const bits=out.steps.map(x=>x.bits).join('')
 const size=bits.length-out.padding
 slider.value=String(i)
 el('where').textContent='Game '+s.game+' of '+out.games+'   /   Ply '+s.ply+'   /   '+(s.ply%2?'White':'Black')+' plays '+s.san
 el('prev').toggleAttribute('disabled',!i)
 el('next').toggleAttribute('disabled',i===out.steps.length-1)
 el('change').textContent=after?'Show before':'Show after'
 el('phase').textContent=after?'After the move':'Before the move'
 el('board').innerHTML=new Chess(after?s.after:s.before).board().flat().map((piece,j)=>{
 const sq='abcdefgh'[j%8]+(8-Math.floor(j/8))
 const glyph=piece?String.fromCodePoint((piece.color==='w'?9812:9818)+'kqrbnp'.indexOf(piece.type)):''
 return '<div class="'+(s.uci.slice(0,4).includes(sq)?'gold':(j+Math.floor(j/8))%2?'blue':'')+'"><small>'+sq+'</small>'+glyph+'</div>'
 }).join('')
 el('rule').textContent=n+' legal '+(n===1?'move':'moves')+' → '+choices.length+' usable → '+k+' bits'
 el('explain').textContent=k?(reverse?'Find '+s.san+' in the table. Append '+s.bits+' to the recovered bits.':'Read '+s.bits+' (value '+parseInt(s.bits,2)+'). Row '+(choices.findIndex(x=>x.bits===s.bits)+1)+' gives '+s.uci+', written '+s.san+'.'):'Only '+s.san+' is legal. Play it without advancing the bit position.'
 el('rows').innerHTML=[...choices,...excluded.map(move=>({move,bits:null}))].map(({move,bits},j)=>'<tr class="'+(move.lan===s.uci?'hit':bits===null?'dim':'')+'"><td>'+(j+1)+'</td><td>'+move.lan+'</td><td>'+move.san+'</td><td>'+(bits===null?'Excluded':bits||'Forced')+'</td></tr>').join('')
 const hit=document.querySelector<HTMLElement>('.hit')!
 el('table').scrollTop=hit.offsetTop-140
 const lo=Math.max(0,Math.floor(offset/8)-2)*8
 el('binary').innerHTML=(lo?'… ':'')+bits.slice(lo,lo+48).split('').map((v,j)=>{
 const t=lo+j
 return (j%8===0?' ':'')+'<span class="'+(t>=offset&&t<offset+k?'gold':'')+'">'+(t>=size?'<u>'+v+'</u>':v)+'</span>'
 }).join('')+(lo+48<bits.length?' …':'')
 el('count').textContent=offset+' bits before this move • '+size+' message bits • '+out.padding+' padding bits'
 el('bytes').textContent=Array.from(new TextEncoder().encode(out.text),b=>String(b)+' = '+b.toString(2).padStart(8,'0')).join('   |   ')
}
el('go').onclick=run
el('prev').onclick=()=>{i--;render()}
el('next').onclick=()=>{i++;render()}
el('change').onclick=()=>{after=!after;render()}
slider.oninput=()=>{i=Number(slider.value);render()}
input.oninput=()=>{el('work').hidden=true}
function mode(r:boolean){reverse=r;el('go').textContent=r?'Read moves':'Build game';input.setAttribute('aria-label',r?'PGN':'Message')}
el('swap').onclick=()=>{const value=reverse?out.text:out.pgn;mode(!reverse);input.value=value;run()}
const examples:[string,string,number][]=[['A','A',0],['B','B',1],['AB','AB',2],['Emoji','🙂',0],['5 bits','hello world!',8],['Padding','hello world!',23],['Forced move','hello world!'.repeat(5),106],['Game 2','A'.repeat(10),18]]
for(const [name,text,j] of examples){const btn=document.createElement('button');btn.textContent=name;btn.onclick=()=>{mode(false);input.value=text;run();i=j;render()};el('samples').append(btn)}
el('direction').onclick=()=>{mode(!reverse);input.value=reverse?'1. e4 Nh6':'A';run()}
run()
