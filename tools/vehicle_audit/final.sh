#!/bin/bash
# final.sh port label : 60 s audit on three maps
for pl in oldcity camp deccan; do timeout 300 node run_audit.js $pl 60 $1 | python3 -c "import json,sys; l=sys.stdin.readline(); d=json.loads(l); d.pop('examples',None); print('$2', json.dumps({k:d.get(k) for k in ('place','vehicles','overlapPairFrames','distinctOverlapPairs','pedHitFrames','distinctPedHits','footpathPct','jumps','spins','movingPct','redRuns')}))"; done
