#!/bin/bash
# Cuts the licensed clips (footage/src/<name>.mov, see music.md) into 1080x1920 frames that reels.html plays at 30 fps.
# Columns: name, start (s), frames, crop centre x (0-1), crop height and top edge as a share of the clip height.
# 24, 25 and 50 fps clips run up to 1.25x faster, so no frame repeats.
cd "$(dirname "$0")/footage" || exit 1
cut_(){ local n=$1 c=$1; [ -f "src/$n.mov" ] || c=${n%2}
 local r=$(ffprobe -v error -select_streams v:0 -show_entries stream=r_frame_rate -of csv=p=0 "src/$c.mov") v=
 case $r in 24/1|24000/1001) v='setpts=PTS/1.25,';; 25/1|50/1) v='setpts=PTS/1.2,';; esac
 rm -rf "$n"; mkdir "$n"
 ffmpeg -v error -ss "$2" -i "src/$c.mov" -an -vf "${v}fps=30,crop=ih*$5*9/16:ih*$5:min(iw-ow\,max(0\,iw*$4-ow/2)):ih*$6,scale=1080:1920:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt601:out_range=pc,format=yuvj420p" -frames:v "$3" -q:v 2 "$n/%04d.jpg"
 echo "$n $(ls "$n" | wc -l)/$3"; }
export -f cut_
grep -E "${1:-.}" <<'T' | xargs -P4 -L1 bash -c 'cut_ "$@"' _
flame 0.5 87 .5 1 0
night 0 87 .8 1 0
burners 1.5 87 .5 1 0
sun 2 87 .5 1 0
valley 9 87 .47 1 0
ridge 14 87 .62 1 0
town 9 87 .42 1 0
sky 2 116 .5 1 0
lion 0.5 91 .465 1 0
elephant 2.2 46 .24 .7 .3
leopard 4 46 .44 1 0
buffalo 0.2 46 .66 1 0
cheetah 5.8 46 .44 1 0
rhino 16 46 .7 .8 .2
lion2 7.4 46 .465 1 0
cheetah2 5 120 .46 1 0
tabby 1 90 .45 1 0
orange 3 60 .56 1 0
bowl 5.6 60 .42 1 0
window 4 60 .5 1 0
ferry 4 90 .5 1 0
car 2 90 .73 1 0
calico 0.85 90 .35 1 0
black 1 119 .68 1 0
tea 4 113 .47 1 0
breakfast 0 90 .47 .88 .06
lagoon 19 90 .74 1 0
baklava 6 90 .48 1 0
glasses 15.5 113 .62 1 0
side 7.4 98 .485 1 0
aspendos 1 75 .5 1 0
obelisk 6 75 .65 1 0
patara 15 50 .5 1 0
uzungol 17 98 .48 1 0
pamukkale 11 98 .45 1 0
pamukkale2 14.2 121 .45 1 0
town2 8 113 .42 1 0
evileye 20.5 113 .47 1 0
bridge 0 78 .28 1 0
boat 1 113 .5 1 0
tea2 9 113 .47 1 0
T
