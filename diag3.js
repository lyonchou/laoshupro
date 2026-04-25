#!/usr/bin/env node
// diag3.js — v3 diagnostic + greedy rebalancer (4 axes, 16 types, 18 questions)

// Options per question: Q1-Q11=3, Q12=4, Q13=4, Q14=3, Q15=3, Q16=4, Q17=3, Q18=3
const OPT_N = [3,3,3,3,3,3,3,3,3,3,3,4,4,3,3,4,3,3];

// QC[q][o] = [S, D, A, H]
// Q1: A=S+2,H+2  B=S-2,H-2,A+1  C=H-1,A+1,D+1
// Q2: A=S+1,D-2  B=D-1,A+1  C=D+2
// Q3: A=D+2,A+1  B=D+1,A-1  C=A-2
// Q4: A=S-1,A+2,H-1  B=S-1,D+1  C=S+2,A-1
// Q5: A=D-1,A-1  B=A+2,H-1  C=D+2,A+1
// Q6: A=S+2,D-1,H+1  B=S-2,D+1  C=A-2
// Q7: A=S+2,A-1  B=S+1,H+2,D+1  C=S-2,H-2,A+1
// Q8: A=D-2,A-1  B=S-1,A+1  C=D+2,S-1
// Q9: A=S+2,A-1,H+1  B=S-1,D+1  C=S-2,A+1
// Q10:A=S+1,D-2,H-1  B=S-2,H-2,A+2  C=D+1,A+1
// Q11:A=A-2,D+1  B=S-1,D-1,A-1  C=A+2
// Q12:A=S+2,H+1,A-1  B=S-1,D-2  C=D+2,S-1  D=H-2,A-1
// Q13:A=S+2,D-1  B=S-1,H-2,A+2  C=D+2,A+1  D=S-2,A-1
// Q14:A=S+2,D-2  B=S-1,H-2,A+2  C=D+2,A-1
// Q15:A=H+2,S+2,A-1  B=H-2,A+2  C=H-1,D+2,S-1
// Q16:A=S+1,D-2,A-1  B=S+2,D+1,H+1  C=S-2,D+1,A-1  D=H-2,A-1,S-1
// Q17:A=H+2,S+1  B=H+1,D+1  C=H-2,S-1
// Q18:A=H+2,S+2  B=H-1,A+1  C=H-2,A+2
const QC_BASE = [
  [[2,0,0,1],[-1,0,1,0],[0,0,1,0]],
  [[1,-2,0,0],[0,-1,1,0],[0,0,0,0]],
  [[0,1,1,0],[0,1,-1,0],[0,0,-2,0]],
  [[-1,0,1,0],[-1,1,0,0],[2,0,-1,0]],
  [[0,-1,-1,0],[0,0,1,0],[0,1,1,0]],
  [[2,-1,0,0],[-2,1,0,0],[0,0,-2,0]],
  [[2,0,-1,0],[1,1,0,1],[-2,0,1,0]],
  [[0,-2,-1,0],[-1,0,1,0],[-1,1,0,0]],
  [[2,0,-1,0],[-1,1,0,0],[-2,0,1,0]],
  [[1,-2,0,0],[-2,0,1,0],[0,1,1,0]],
  [[0,1,-2,0],[-1,-1,-1,0],[0,0,1,0]],
  [[2,0,-1,1],[-1,-2,0,0],[-1,1,0,0],[0,0,-1,0]],
  [[2,-1,0,0],[-1,0,1,-1],[0,1,1,0],[-2,0,-1,0]],
  [[2,-2,0,0],[-1,0,1,-1],[0,1,-1,0]],
  [[1,0,-1,1],[0,0,1,-1],[-1,1,0,-1]],
  [[1,-2,-1,0],[2,1,0,1],[-2,1,-1,0],[-1,0,-1,-1]],
  [[1,0,0,1],[0,1,0,1],[-1,0,0,-1]],
  [[2,0,0,1],[0,0,1,-1],[0,0,2,-1]],
];

const TYPE16_KEYS = [
  'CK_H','CK_N','SQ_H','SQ_N','GP_H','GP_N','CP_H','CP_N',
  'HM_H','HM_N','NT_H','NT_N','CN_H','CN_N','MR_H','MR_N'
];

function rodentBase(S,D,A){
  const s=S>=0,d=D>=0,a=A>=0;
  if( s&&!d&& a)return 'CK';if( s&&!d&&!a)return 'SQ';
  if( s&& d&& a)return 'GP';if( s&& d&&!a)return 'CP';
  if(!s&&!d&& a)return 'HM';if(!s&&!d&&!a)return 'NT';
  if(!s&& d&& a)return 'CN';if(!s&& d&&!a)return 'MR';
}

function getExpected(qc){
  let eS=0,eD=0,eA=0,eH=0;
  for(let q=0;q<18;q++){
    const n=qc[q].length;
    let s=0,d=0,a=0,h=0;
    for(const c of qc[q]){s+=c[0];d+=c[1];a+=c[2];h+=c[3];}
    eS+=s/n;eD+=d/n;eA+=a/n;eH+=h/n;
  }
  return{S:eS,D:eD,A:eA,H:eH};
}

function simulate(qc){
  const freq={};
  TYPE16_KEYS.forEach(k=>freq[k]=0);
  let total=0;
  const idx=new Int8Array(18);

  outer:for(;;){
    let S=0,D=0,A=0,H=0;
    for(let q=0;q<18;q++){const c=qc[q][idx[q]];S+=c[0];D+=c[1];A+=c[2];H+=c[3];}
    if(S===0){S=idx[17]===0?1:-1;}
    if(D===0){D=idx[1]===2?1:-1;}
    if(A===0){A=idx[10]===2?1:-1;}
    if(H===0){H=idx[14]===0?1:-1;}
    freq[rodentBase(S,D,A)+(H>=0?'_H':'_N')]++;
    total++;
    for(let i=17;i>=0;i--){
      if(++idx[i]<OPT_N[i])break;
      idx[i]=0;
      if(i===0)break outer;
    }
  }
  return{freq,total};
}

function printFreq(r,label){
  const t=r.total;
  console.log(`\n${label}`);
  const entries=TYPE16_KEYS.map(k=>({k,p:r.freq[k]/t*100})).sort((a,b)=>b.p-a.p);
  let ok=true;
  for(const{k,p}of entries){
    const bar='█'.repeat(Math.round(p));
    const flag=p<4?' ⚠ UNDER':p>9?' ⚠ OVER':'';
    if(p<4||p>9)ok=false;
    console.log(`  ${k}: ${p.toFixed(2).padStart(6)}%  ${bar}${flag}`);
  }
  return ok;
}

// ── MAIN ──────────────────────────────────────────────
const totalPaths=OPT_N.reduce((a,b)=>a*b,1);
console.log(`老鼠PRO v3 Diagnostic\nTotal paths: ${totalPaths.toLocaleString()}\n`);

let qc=QC_BASE.map(q=>q.map(c=>[...c]));

// Show initial E[axes]
const e0=getExpected(qc);
console.log(`STARTING E[axes]: S=${e0.S.toFixed(3)} D=${e0.D.toFixed(3)} A=${e0.A.toFixed(3)} H=${e0.H.toFixed(3)}`);

console.log('\nRunning initial simulation...');
let t0=Date.now();
const r0=simulate(qc);
console.log(`Done in ${Date.now()-t0}ms`);
printFreq(r0,'INITIAL DISTRIBUTION:');

// ── GREEDY REBALANCER ─────────────────────────────────
console.log('\nREBALANCING (threshold=0.1, no sign-flips):');
const changes=[];
const AXES=['S','D','A','H'];

for(let iter=0;iter<80;iter++){
  const e=getExpected(qc);
  const maxB=Math.max(...AXES.map(a=>Math.abs(e[a])));
  if(maxB<0.10){console.log(`  Converged at iter ${iter} (max|E|=${maxB.toFixed(4)})`);break;}

  // Find most biased axis
  let wAx=AXES[0],wVal=e[AXES[0]];
  for(const ax of AXES){if(Math.abs(e[ax])>Math.abs(wVal)){wAx=ax;wVal=e[ax];}}
  const ai=AXES.indexOf(wAx);
  const dir=wVal>0?1:-1;

  // Find best option to reduce bias (no sign-flip constraint)
  let bQ=-1,bO=-1,bMag=0;
  for(let q=0;q<18;q++){
    for(let o=0;o<qc[q].length;o++){
      const v=qc[q][o][ai];
      const mag=v*dir;
      if(mag>bMag){
        const newV=v-dir;
        if((dir>0&&newV>=0)||(dir<0&&newV<=0)){
          bMag=mag;bQ=q;bO=o;
        }
      }
    }
  }
  if(bQ<0){console.log(`  No sign-safe moves for ${wAx}.`);break;}

  const old=qc[bQ][bO][ai];
  qc[bQ][bO][ai]-=dir;
  const nw=qc[bQ][bO][ai];
  const ch=`Q${bQ+1}${'ABCD'[bO]} ${wAx}: ${old>0?'+':''}${old}→${nw>0?'+':''}${nw}`;
  changes.push(ch);
  console.log(`  [${String(iter+1).padStart(2)}] ${ch}  (E[${wAx}]=${wVal.toFixed(3)})`);
}

console.log(`\nTotal changes: ${changes.length}`);

// Final simulation
console.log('\nRunning final simulation...');
t0=Date.now();
const r1=simulate(qc);
console.log(`Done in ${Date.now()-t0}ms`);
const allOK=printFreq(r1,'FINAL DISTRIBUTION:');

const ef=getExpected(qc);
console.log(`\nFinal E[axes]: S=${ef.S.toFixed(3)} D=${ef.D.toFixed(3)} A=${ef.A.toFixed(3)} H=${ef.H.toFixed(3)}`);
console.log(`✅ All in 4–9% band: ${allOK?'YES':'NO'}`);

const out=TYPE16_KEYS.map(k=>({k,p:r1.freq[k]/r1.total*100})).filter(x=>x.p<4||x.p>9);
if(out.length)console.log('  Out-of-band: '+out.map(x=>`${x.k}=${x.p.toFixed(1)}%`).join(', '));

console.log('\nFINAL QC (adjusted):');
qc.forEach((opts,q)=>{
  const line=opts.map((c,o)=>`${'ABCD'[o]}:[${c.join(',')}]`).join('  ');
  console.log(`  Q${String(q+1).padStart(2)}: ${line}`);
});
