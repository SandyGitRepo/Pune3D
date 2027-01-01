#!/bin/bash
# bake + audit every place; summary in /tmp/people_all.txt
cd "$(dirname "$0")"
for p in ${@:-oldcity south deccan coep east camp bund agakhan wanowrie university kalyani ftii pashan phule}; do
  node bake_walk.js $p 2>&1 | sed 's/\["[^]]*\]//' 
  node run.js $p 2>&1 | head -3
done
