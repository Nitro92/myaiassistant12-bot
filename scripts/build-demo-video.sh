#!/usr/bin/env bash
set -euo pipefail

project_root="$(cd "$(dirname "$0")/.." && pwd)"
source_dir="${1:-$project_root/docs/screenshots}"
output_file="${2:-$project_root/docs/my-ai-assistant-demo.mp4}"
font_file="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

mkdir -p "$(dirname "$output_file")"

ffmpeg -y \
  -f lavfi -t 3 -i "color=c=0x070a13:s=1080x1920:r=30" \
  -loop 1 -t 5 -i "$source_dir/reminder-created.jpeg" \
  -loop 1 -t 6 -i "$source_dir/reminder-delivered.jpeg" \
  -f lavfi -t 4 -i "color=c=0x070a13:s=1080x1920:r=30" \
  -filter_complex "
    [0:v]
      drawtext=fontfile='$font_file':text='MY AI ASSISTANT':fontcolor=0x9ca3ff:fontsize=42:x=(w-text_w)/2:y=610,
      drawtext=fontfile='$font_file':text='Telegram-ассистент с памятью':fontcolor=white:fontsize=66:x=(w-text_w)/2:y=710,
      drawtext=fontfile='$font_file':text='и умными напоминаниями':fontcolor=white:fontsize=66:x=(w-text_w)/2:y=800,
      drawtext=fontfile='$font_file':text='Cloudflare Workers  •  OpenAI  •  Telegram':fontcolor=0xaab3cb:fontsize=30:x=(w-text_w)/2:y=930,
      fps=30,setsar=1,trim=duration=3,setpts=PTS-STARTPTS,
      fade=t=in:st=0:d=0.4,fade=t=out:st=2.6:d=0.4
      [intro];
    [1:v]
      scale=-2:1650,
      pad=1080:1920:(ow-iw)/2:220:color=0x070a13,
      drawtext=fontfile='$font_file':text='1. Обычная фраза — готовое напоминание':fontcolor=white:fontsize=40:x=(w-text_w)/2:y=70,
      drawtext=fontfile='$font_file':text='Бот сам определяет время и сохраняет задачу':fontcolor=0xaab3cb:fontsize=27:x=(w-text_w)/2:y=135,
      fps=30,setsar=1,trim=duration=5,setpts=PTS-STARTPTS,
      fade=t=in:st=0:d=0.4,fade=t=out:st=4.6:d=0.4
      [created];
    [2:v]
      scale=-2:1650,
      pad=1080:1920:(ow-iw)/2:220:color=0x070a13,
      drawtext=fontfile='$font_file':text='2. Уведомление приходит точно по времени':fontcolor=white:fontsize=38:x=(w-text_w)/2:y=70,
      drawtext=fontfile='$font_file':text='Выполнить или отложить можно одной кнопкой':fontcolor=0xaab3cb:fontsize=27:x=(w-text_w)/2:y=135,
      fps=30,setsar=1,trim=duration=6,setpts=PTS-STARTPTS,
      fade=t=in:st=0:d=0.4,fade=t=out:st=5.6:d=0.4
      [delivered];
    [3:v]
      drawtext=fontfile='$font_file':text='ТЕКСТ  •  ГОЛОС  •  ПАМЯТЬ':fontcolor=0x9ca3ff:fontsize=38:x=(w-text_w)/2:y=560,
      drawtext=fontfile='$font_file':text='Разовые и повторяющиеся задачи':fontcolor=white:fontsize=54:x=(w-text_w)/2:y=680,
      drawtext=fontfile='$font_file':text='Перенос  •  Выполнение  •  История':fontcolor=white:fontsize=46:x=(w-text_w)/2:y=770,
      drawtext=fontfile='$font_file':text='12 автоматических тестов':fontcolor=0x39d98a:fontsize=38:x=(w-text_w)/2:y=900,
      drawtext=fontfile='$font_file':text='myaiassistant12-bot.solo032592.workers.dev/demo':fontcolor=0xaab3cb:fontsize=25:x=(w-text_w)/2:y=1020,
      drawtext=fontfile='$font_file':text='Вячеслав Соломатин  •  AI и автоматизация':fontcolor=0x737d99:fontsize=25:x=(w-text_w)/2:y=1280,
      fps=30,setsar=1,trim=duration=4,setpts=PTS-STARTPTS,
      fade=t=in:st=0:d=0.4,fade=t=out:st=3.6:d=0.4
      [outro];
    [intro][created][delivered][outro]concat=n=4:v=1:a=0,
      format=yuv420p
      [video]
  " \
  -map "[video]" \
  -r 30 \
  -c:v libx264 \
  -preset medium \
  -crf 20 \
  -movflags +faststart \
  -an \
  "$output_file"

echo "Created $output_file"
