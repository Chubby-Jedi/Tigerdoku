"use strict";
function rng(seed){ let s=seed>>>0;return n=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)%n} }
function shuffle(a,r){for(let i=a.length-1;i>0;i--){let j=r(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
function neighbors(i,n){const a=i/n|0,b=i%n;return [...(a?[i-n]:[]),...(a<n-1?[i+n]:[]),...(b?[i-1]:[]),...(b<n-1?[i+1]:[])];}
function solve(g,n,limit=2){
 const path=[],answers=[];
 function put(row,cols,regions,prev){
  if(answers.length>=limit)return;
  if(row===n){answers.push([...path]);return}
  for(let c=0;c<n;c++){
   const i=row*n+c, bit=1<<c, reg=1<<g[i];
   if((cols&bit)||(regions&reg)||Math.abs(prev-c)<=1)continue;
   path[row]=i;put(row+1,cols|bit,regions|reg,c);
  }
 }put(0,0,0,-10);return answers;
}
function clashes(g,n,selected){
 const bad=new Set; const a=Array.from(selected);
 for(let j=0;j<a.length;j++)for(let k=j+1;k<a.length;k++){
  const x=a[j],y=a[k],dr=Math.abs((x/n|0)-(y/n|0)),dc=Math.abs(x%n-y%n);
  if(dr===0||dc===0||g[x]===g[y]||(dr<=1&&dc<=1)){bad.add(x);bad.add(y)}
 }
 return bad;
}
function connected(g,k,n){
 const first=g.indexOf(k);if(first<0)return false;const visits=new Set([first]);
 for(const x of visits)for(const j of neighbors(x,n))if(g[j]===k)visits.add(j);
 return visits.size===g.filter(j=>j===k).length;
}
function generate(n,r){
 for(let t=0;t<100000;t++){
  let sol=shuffle(Array.from({length:n},(_,i)=>i),r);
  if(sol.some((c,j)=>j&&Math.abs(c-sol[j-1])<=1))continue;
  const locked=new Set(shuffle(Array.from({length:n},(_,i)=>i),r).slice(0,Math.max(n-5,0)+r(3)));
  let g=Array(n*n).fill(-1),front=[];
  for(let row=0;row<n;row++)g[row*n+sol[row]]=row;
  function expand(i,k){for(const v of neighbors(i,n))if(g[v]<0)front.push([v,k]);}
  for(let row=0;row<n;row++)if(!locked.has(row))expand(row*n+sol[row],row);
  while(front.length){const at=r(front.length),[i,k]=front[at];front[at]=front.at(-1);front.pop();if(g[i]<0){g[i]=k;expand(i,k)}}
  if(g.includes(-1)||solve(g,n).length!==1)continue;
  const seeds=new Set(sol.map((c,j)=>j*n+c));
  for(let step=0;step<n*n*6;step++){
   const i=r(n*n);if(seeds.has(i))continue;
   const nb=neighbors(i,n);const k=g[nb[r(nb.length)]],old=g[i];if(k===old)continue;
   const sz=g.filter(a=>a===k).length;
   if(sz>n*2&&r(4))continue;
   g[i]=k;
   if(!connected(g,old,n)||solve(g,n).length!==1)g[i]=old;
  }
  return g;
 }throw Error("Could not generate unique board "+n)
}
module.exports={rng,shuffle,neighbors,solve,clashes,generate};
