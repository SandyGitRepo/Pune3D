#!/bin/bash
# usage: multi.sh place runs secs
for i in $(seq 1 $2); do timeout 300 node run_audit.js $1 $3 | python3 -c "import json,sys; l=sys.stdin.readline(); d=json.loads(l); ex=d.pop('examples'); print({k:d[k] for k in ('place','overlapPairFrames','distinctOverlapPairs','pedHitFrames','distinctPedHits','footpathPct','jumps','spins','movingPct','respawns','redRuns','stoppedBecause')}); [print('  ',x) for x in ex['overlap']]"; done
