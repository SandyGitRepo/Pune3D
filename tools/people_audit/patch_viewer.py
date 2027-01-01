"""Apply the people v49 hooks to a viewer.js that does not have them yet (used when merging release branches)."""
import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b):
    global s
    assert s.count(a) == 1, (a[:80], s.count(a)); s = s.replace(a, b)
import re
m = re.search(r'import\{initCrowdSystem\}from"\./crowd/system\.js\?v=[0-9.]+";', s); assert m
s = s.replace(m.group(0), 'import{initCrowdSystem}from"./crowd/system.js?v=49.0";import{loadWalkSurface,bindWalkSurface,walkHeight}from"./people/walk_surface.js?v=49.0";import{initHDPeople}from"./people/hd_people.js?v=49.0";')
rep('var op=1,Oh=0,mt=new ts;', 'var op=1,Oh=0,mt=new ts;window.__wadaScene=mt;window.__wadaDnGet=()=>dn;window.__RC=Hr;window.__V3=R;')
rep('try{let t=await fetch(ss+"wada_traffic.json");if(t.ok){let n=await t.json();await tb,sb(n)}}',
    'try{let _wl=loadWalkSurface(ss),t=await fetch(ss+"wada_traffic.json");if(t.ok){let n=await t.json();await tb,await _wl,sb(n);try{window.__wadaHDPeople=initHDPeople({scene:mt,camera:xe,gltfLoader:up,decode:pp,AnimationMixer:yo,makeMaterial:()=>softSkin(new $e({vertexColors:!0,roughness:.72,metalness:0})),addShadow:personShadow,getMovers:()=>dn?.movers,getWalkPos:()=>tt==="walk"?W.pos:xe.position,quality:window.__river?.quality,dir:ss,groundAt:(x,z)=>wadaStepY(x,z,sn(x,z)+.03),isOpen:(x,z)=>ea(x,z,!1)})}catch(_hp){console.warn("HD people skipped:",_hp)}}}')
rep('let d=i.people||[],p=0,g=0,', 'let _W=bindWalkSurface(s),d=i.people||[],p=0,g=0,')
rep('if(E.type==="v")continue;E.type==="s"&&_seatBenches.push', 'if(E.type!=="v"&&_W.still){let fy=_W.still[f/5];if(fy===null){g++;continue}fy!==void 0&&(x=E.type==="s"?fy+.34:fy-Math.min(_sMinY[_]||0,0)+.03)}if(E.type==="v")continue;E.type==="s"&&_seatBenches.push')
rep('u({pid:_,still:!0,car:!1,x:w,', 'u({pid:_,pi:f/5,seat:E.type==="s",still:!0,car:!1,x:w,')
rep('stDy=Math.abs(n[r*3+1]-n[s*3+1]);e.car||(u=stDy>.8?u+.34:i.efp[t]&&h>3.5&&h<o-3.5?u+.16:Math.max(sn(e.x,e.z)+.05,u+.09),u=wadaStepY(e.x,e.z,u))',
    'stDy=Math.abs(n[r*3+1]-n[s*3+1]),_wh;e.car||(_wh=walkHeight(t,e.dir>0?h:o-h,e.dir>0?c:-c),_wh===_wh?u=_wh+.03:(u=stDy>.8?u+.34:i.efp[t]&&h>3.5&&h<o-3.5?u+.16:Math.max(sn(e.x,e.z)+.05,u+.09),u=wadaStepY(e.x,e.z,u)))')
rep('if(x*x+b*b>p)continue;let E=m*16', 'if(x*x+b*b>p||y.hd)continue;let E=m*16')
rep('window.__wadaCrowd&&window.__wadaCrowd.update(t),', 'window.__wadaCrowd&&window.__wadaCrowd.update(t),window.__wadaHDPeople&&window.__wadaHDPeople.update(t),')
open(p, 'w').write(s); print('patched', p)
