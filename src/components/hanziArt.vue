<script setup lang="ts">
import { computed } from 'vue'
import { getHanziById } from '../data/hanziBank'

const props = defineProps<{
  hanziId: string
  /** 在「象形魔术窗」点击「变一变」后叠加淡淡象形汉字轮廓 */
  showMorph?: boolean
}>()

const entry = computed(() => getHanziById(props.hanziId))
</script>

<template>
  <div class="art-wrap" :class="{ morphing: showMorph }" :data-art-id="hanziId">
    <svg class="art-svg" viewBox="0 0 120 120" role="img" :aria-label="entry?.word ?? hanziId">
      <!-- ===== TIER 1: 24 经典象形与自然字 ===== -->

      <!-- 日: 暖阳 -->
      <g v-if="hanziId === 'ri'">
        <g stroke="#f4a261" stroke-width="5" stroke-linecap="round">
          <line x1="60" y1="10" x2="60" y2="22" />
          <line x1="60" y1="98" x2="60" y2="110" />
          <line x1="10" y1="60" x2="22" y2="60" />
          <line x1="98" y1="60" x2="110" y2="60" />
          <line x1="24" y1="24" x2="33" y2="33" />
          <line x1="87" y1="87" x2="96" y2="96" />
          <line x1="96" y1="24" x2="87" y2="33" />
          <line x1="33" y1="87" x2="24" y2="96" />
        </g>
        <circle cx="60" cy="60" r="29" fill="#ffd166" stroke="#3b2a1a" stroke-width="3.5" />
        <circle cx="50" cy="56" r="3.2" fill="#3b2a1a" />
        <circle cx="70" cy="56" r="3.2" fill="#3b2a1a" />
        <circle cx="44" cy="64" r="4" fill="#f38b70" opacity="0.65" />
        <circle cx="76" cy="64" r="4" fill="#f38b70" opacity="0.65" />
        <path d="M53 66 Q60 73 67 66" fill="none" stroke="#3b2a1a" stroke-width="3" stroke-linecap="round" />
      </g>

      <!-- 月: 弯月 -->
      <g v-else-if="hanziId === 'yue'">
        <circle cx="90" cy="28" r="4" fill="#ffd166" stroke="#3b2a1a" stroke-width="2" />
        <circle cx="28" cy="84" r="3.2" fill="#ffd166" stroke="#3b2a1a" stroke-width="1.8" />
        <path
          d="M72 20 A38 38 0 1 0 92 84 A29 29 0 1 1 72 20 Z"
          fill="#ffe082"
          stroke="#3b2a1a"
          stroke-width="3.5"
          stroke-linejoin="round"
        />
        <circle cx="48" cy="58" r="2.8" fill="#3b2a1a" />
        <path d="M44 68 Q52 73 58 67" fill="none" stroke="#3b2a1a" stroke-width="2.6" stroke-linecap="round" />
      </g>

      <!-- 山: 三座青山 -->
      <g v-else-if="hanziId === 'shan'">
        <path
          d="M12 96 L32 48 L48 76 L62 24 L80 76 L94 52 L110 96 Z"
          fill="#6ab570"
          stroke="#3b2a1a"
          stroke-width="3.5"
          stroke-linejoin="round"
        />
        <path d="M52 44 L62 24 L72 44 L66 40 L62 45 L58 40 Z" fill="#fffdf8" stroke="#3b2a1a" stroke-width="2.4" stroke-linejoin="round" />
        <line x1="10" y1="96" x2="110" y2="96" stroke="#3b2a1a" stroke-width="3.5" stroke-linecap="round" />
      </g>

      <!-- 水: 流水波纹 -->
      <g v-else-if="hanziId === 'shui'">
        <path
          d="M60 16 C60 16 86 50 86 72 A26 26 0 1 1 34 72 C34 50 60 16 60 16 Z"
          fill="#70c8e8"
          stroke="#3b2a1a"
          stroke-width="3.5"
          stroke-linejoin="round"
        />
        <path d="M46 72 Q52 54 60 40" fill="none" stroke="#fffdf8" stroke-width="4" stroke-linecap="round" opacity="0.8" />
        <path d="M18 102 Q34 94 50 102 T82 102 T106 102" fill="none" stroke="#3b9ec9" stroke-width="4.5" stroke-linecap="round" />
      </g>

      <!-- 火: 暖火苗 -->
      <g v-else-if="hanziId === 'huo'">
        <path
          d="M60 16 C75 36 92 50 90 74 C88 94 74 104 60 104 C44 104 30 92 30 74 C30 56 44 46 46 34 C51 42 54 32 60 16 Z"
          fill="#f27a54"
          stroke="#3b2a1a"
          stroke-width="3.5"
          stroke-linejoin="round"
        />
        <path
          d="M60 46 C70 58 76 68 74 82 C72 93 66 98 60 98 C52 98 46 91 46 81 C46 70 54 62 60 46 Z"
          fill="#ffd166"
          stroke="#3b2a1a"
          stroke-width="2.6"
          stroke-linejoin="round"
        />
      </g>

      <!-- 木: 小树 -->
      <g v-else-if="hanziId === 'mu_wood'">
        <rect x="52" y="56" width="16" height="46" rx="5" fill="#b8824c" stroke="#3b2a1a" stroke-width="3.5" />
        <path d="M52 96 L36 104 M68 96 L84 104" stroke="#3b2a1a" stroke-width="3.5" stroke-linecap="round" />
        <circle cx="60" cy="40" r="24" fill="#6ab570" stroke="#3b2a1a" stroke-width="3.5" />
        <circle cx="42" cy="50" r="16" fill="#7bc47f" stroke="#3b2a1a" stroke-width="3.2" />
        <circle cx="78" cy="50" r="16" fill="#5da663" stroke="#3b2a1a" stroke-width="3.2" />
      </g>

      <!-- 林: 双树成林 -->
      <g v-else-if="hanziId === 'lin'">
        <rect x="33" y="62" width="12" height="38" rx="4" fill="#b8824c" stroke="#3b2a1a" stroke-width="3.2" />
        <circle cx="39" cy="48" r="21" fill="#7bc47f" stroke="#3b2a1a" stroke-width="3.2" />
        <rect x="75" y="56" width="12" height="44" rx="4" fill="#a6713d" stroke="#3b2a1a" stroke-width="3.2" />
        <circle cx="81" cy="42" r="22" fill="#5aa860" stroke="#3b2a1a" stroke-width="3.2" />
        <line x1="16" y1="100" x2="104" y2="100" stroke="#3b2a1a" stroke-width="3.2" stroke-linecap="round" />
      </g>

      <!-- 雨: 云落雨滴 -->
      <g v-else-if="hanziId === 'yu_rain'">
        <path
          d="M32 58 H88 A16 16 0 0 0 84 27 A22 22 0 0 0 42 28 A15 15 0 0 0 32 58 Z"
          fill="#d9eef8"
          stroke="#3b2a1a"
          stroke-width="3.5"
          stroke-linejoin="round"
        />
        <g fill="#5cb8e4" stroke="#3b2a1a" stroke-width="2.4">
          <path d="M38 70 Q43 80 38 86 Q33 80 38 70 Z" />
          <path d="M60 76 Q65 86 60 92 Q55 86 60 76 Z" />
          <path d="M82 70 Q87 80 82 86 Q77 80 82 70 Z" />
          <path d="M49 90 Q54 100 49 106 Q44 100 49 90 Z" />
          <path d="M72 92 Q77 102 72 108 Q67 102 72 92 Z" />
        </g>
      </g>

      <!-- 云: 白云 -->
      <g v-else-if="hanziId === 'yun'">
        <path
          d="M26 80 H92 A18 18 0 0 0 88 45 A25 25 0 0 0 40 44 A19 19 0 0 0 26 80 Z"
          fill="#fffdf9"
          stroke="#3b2a1a"
          stroke-width="3.5"
          stroke-linejoin="round"
        />
        <circle cx="50" cy="60" r="2.8" fill="#3b2a1a" />
        <circle cx="70" cy="60" r="2.8" fill="#3b2a1a" />
        <path d="M54 68 Q60 73 66 68" fill="none" stroke="#3b2a1a" stroke-width="2.6" stroke-linecap="round" />
      </g>

      <!-- 花: 小花朵 -->
      <g v-else-if="hanziId === 'hua'">
        <path d="M60 66 V104" stroke="#4d9b58" stroke-width="5.5" stroke-linecap="round" />
        <path d="M60 88 Q42 86 38 74 Q54 74 60 88 Z" fill="#6ab570" stroke="#3b2a1a" stroke-width="2.8" stroke-linejoin="round" />
        <path d="M60 86 Q78 84 82 72 Q66 72 60 86 Z" fill="#6ab570" stroke="#3b2a1a" stroke-width="2.8" stroke-linejoin="round" />
        <g fill="#f78da7" stroke="#3b2a1a" stroke-width="3">
          <circle cx="60" cy="30" r="14" />
          <circle cx="80" cy="44" r="14" />
          <circle cx="72" cy="64" r="14" />
          <circle cx="48" cy="64" r="14" />
          <circle cx="40" cy="44" r="14" />
        </g>
        <circle cx="60" cy="48" r="13" fill="#ffd166" stroke="#3b2a1a" stroke-width="3" />
      </g>

      <!-- 草: 小嫩草 -->
      <g v-else-if="hanziId === 'cao'">
        <path d="M18 98 Q60 88 102 98" fill="none" stroke="#a97142" stroke-width="6" stroke-linecap="round" />
        <path d="M40 94 Q28 60 22 44 Q42 54 48 92 Z" fill="#7bc47f" stroke="#3b2a1a" stroke-width="3" stroke-linejoin="round" />
        <path d="M60 92 Q58 46 60 24 Q72 48 66 92 Z" fill="#5aa860" stroke="#3b2a1a" stroke-width="3" stroke-linejoin="round" />
        <path d="M80 94 Q92 60 98 44 Q78 54 72 92 Z" fill="#7bc47f" stroke="#3b2a1a" stroke-width="3" stroke-linejoin="round" />
      </g>

      <!-- 鸟: 小鸟 -->
      <g v-else-if="hanziId === 'niao'">
        <line x1="18" y1="96" x2="102" y2="96" stroke="#a97142" stroke-width="5.5" stroke-linecap="round" />
        <path d="M54 84 V96 M66 84 V96" stroke="#3b2a1a" stroke-width="3.2" stroke-linecap="round" />
        <path
          d="M36 66 C34 42 52 28 70 34 C84 38 88 54 86 68 C84 82 68 88 50 86 C36 84 22 76 18 66 C26 66 32 64 36 66 Z"
          fill="#f4a261"
          stroke="#3b2a1a"
          stroke-width="3.4"
          stroke-linejoin="round"
        />
        <path d="M52 58 Q68 54 74 70 Q58 76 52 58 Z" fill="#ffd166" stroke="#3b2a1a" stroke-width="2.6" />
        <polygon points="86,46 102,52 86,58" fill="#e76f51" stroke="#3b2a1a" stroke-width="2.8" stroke-linejoin="round" />
        <circle cx="74" cy="46" r="3.4" fill="#3b2a1a" />
      </g>

      <!-- 鱼: 小鱼 -->
      <g v-else-if="hanziId === 'yu_fish'">
        <polygon points="84,60 108,38 104,60 108,82" fill="#f4a261" stroke="#3b2a1a" stroke-width="3.4" stroke-linejoin="round" />
        <ellipse cx="54" cy="60" rx="34" ry="23" fill="#4ec3b4" stroke="#3b2a1a" stroke-width="3.5" />
        <path d="M52 38 Q62 24 72 40" fill="#f4a261" stroke="#3b2a1a" stroke-width="3" stroke-linejoin="round" />
        <path d="M46 44 Q52 60 46 76" fill="none" stroke="#3b2a1a" stroke-width="2.6" stroke-linecap="round" />
        <circle cx="34" cy="54" r="4" fill="#fffdf8" stroke="#3b2a1a" stroke-width="2.4" />
        <circle cx="33" cy="54" r="1.8" fill="#3b2a1a" />
        <circle cx="14" cy="46" r="4" fill="#bfe8f7" stroke="#3b2a1a" stroke-width="2" />
        <circle cx="18" cy="34" r="2.6" fill="#bfe8f7" stroke="#3b2a1a" stroke-width="1.8" />
      </g>

      <!-- 虫: 可爱毛毛虫 -->
      <g v-else-if="hanziId === 'chong'">
        <path d="M32 42 Q26 28 20 30 M42 40 Q42 26 48 26" fill="none" stroke="#3b2a1a" stroke-width="3" stroke-linecap="round" />
        <circle cx="88" cy="76" r="13" fill="#90cf76" stroke="#3b2a1a" stroke-width="3.2" />
        <circle cx="70" cy="68" r="14" fill="#7bc47f" stroke="#3b2a1a" stroke-width="3.2" />
        <circle cx="52" cy="74" r="15" fill="#90cf76" stroke="#3b2a1a" stroke-width="3.2" />
        <circle cx="34" cy="60" r="17" fill="#f27a54" stroke="#3b2a1a" stroke-width="3.4" />
        <circle cx="28" cy="56" r="3" fill="#3b2a1a" />
        <circle cx="39" cy="56" r="3" fill="#3b2a1a" />
        <path d="M29 66 Q34 71 39 66" fill="none" stroke="#3b2a1a" stroke-width="2.6" stroke-linecap="round" />
      </g>

      <!-- 马: 小马 -->
      <g v-else-if="hanziId === 'ma_horse'">
        <path d="M32 76 L28 102 M46 78 L46 102 M74 78 L74 102 M86 76 L90 102" stroke="#3b2a1a" stroke-width="4.5" stroke-linecap="round" />
        <path d="M88 64 Q104 64 104 84" fill="none" stroke="#6f4628" stroke-width="5.5" stroke-linecap="round" />
        <rect x="30" y="54" width="58" height="28" rx="14" fill="#c98d56" stroke="#3b2a1a" stroke-width="3.4" />
        <path d="M32 60 L24 30 L42 24 L50 48 Z" fill="#c98d56" stroke="#3b2a1a" stroke-width="3.4" stroke-linejoin="round" />
        <path d="M24 34 L14 42 L20 50 L32 46 Z" fill="#e6be94" stroke="#3b2a1a" stroke-width="3" stroke-linejoin="round" />
        <path d="M38 24 Q48 34 46 50" fill="none" stroke="#6f4628" stroke-width="5" stroke-linecap="round" />
        <circle cx="30" cy="36" r="2.8" fill="#3b2a1a" />
      </g>

      <!-- 羊: 小绵羊 -->
      <g v-else-if="hanziId === 'yang'">
        <path d="M32 38 Q22 24 36 22 Q44 22 44 34" fill="none" stroke="#b5834d" stroke-width="5.5" stroke-linecap="round" />
        <path d="M88 38 Q98 24 84 22 Q76 22 76 34" fill="none" stroke="#b5834d" stroke-width="5.5" stroke-linecap="round" />
        <circle cx="60" cy="40" r="18" fill="#fffdf9" stroke="#3b2a1a" stroke-width="3.2" />
        <circle cx="42" cy="48" r="15" fill="#fffdf9" stroke="#3b2a1a" stroke-width="3.2" />
        <circle cx="78" cy="48" r="15" fill="#fffdf9" stroke="#3b2a1a" stroke-width="3.2" />
        <ellipse cx="60" cy="68" rx="24" ry="26" fill="#fde9d2" stroke="#3b2a1a" stroke-width="3.4" />
        <circle cx="51" cy="64" r="3.2" fill="#3b2a1a" />
        <circle cx="69" cy="64" r="3.2" fill="#3b2a1a" />
        <path d="M55 75 Q60 80 65 75" fill="none" stroke="#3b2a1a" stroke-width="2.6" stroke-linecap="round" />
      </g>

      <!-- 牛: 小牛 -->
      <g v-else-if="hanziId === 'niu'">
        <path d="M34 38 Q18 24 28 16 Q36 22 42 32" fill="#f2dec0" stroke="#3b2a1a" stroke-width="3.2" stroke-linejoin="round" />
        <path d="M86 38 Q102 24 92 16 Q84 22 78 32" fill="#f2dec0" stroke="#3b2a1a" stroke-width="3.2" stroke-linejoin="round" />
        <rect x="28" y="34" width="64" height="58" rx="26" fill="#c79563" stroke="#3b2a1a" stroke-width="3.5" />
        <ellipse cx="60" cy="76" rx="25" ry="17" fill="#f7c8b8" stroke="#3b2a1a" stroke-width="3" />
        <circle cx="46" cy="54" r="3.5" fill="#3b2a1a" />
        <circle cx="74" cy="54" r="3.5" fill="#3b2a1a" />
        <circle cx="51" cy="74" r="3" fill="#3b2a1a" />
        <circle cx="69" cy="74" r="3" fill="#3b2a1a" />
      </g>

      <!-- 门: 双开木门 -->
      <g v-else-if="hanziId === 'men'">
        <rect x="22" y="18" width="76" height="86" rx="10" fill="#d49e66" stroke="#3b2a1a" stroke-width="3.5" />
        <rect x="30" y="26" width="28" height="76" rx="4" fill="#f0cba0" stroke="#3b2a1a" stroke-width="3" />
        <rect x="62" y="26" width="28" height="76" rx="4" fill="#f0cba0" stroke="#3b2a1a" stroke-width="3" />
        <circle cx="52" cy="64" r="3.8" fill="#e76f51" stroke="#3b2a1a" stroke-width="2" />
        <circle cx="68" cy="64" r="3.8" fill="#e76f51" stroke="#3b2a1a" stroke-width="2" />
      </g>

      <!-- 田: 四格稻田 -->
      <g v-else-if="hanziId === 'tian_field'">
        <rect x="20" y="20" width="80" height="80" rx="12" fill="#8ad17c" stroke="#3b2a1a" stroke-width="3.8" />
        <rect x="20" y="20" width="40" height="40" fill="#a8de8a" stroke="#3b2a1a" stroke-width="3" />
        <rect x="60" y="60" width="40" height="40" fill="#a8de8a" stroke="#3b2a1a" stroke-width="3" />
        <line x1="60" y1="20" x2="60" y2="100" stroke="#3b2a1a" stroke-width="4" />
        <line x1="20" y1="60" x2="100" y2="60" stroke="#3b2a1a" stroke-width="4" />
      </g>

      <!-- 口: 开心嘴巴 -->
      <g v-else-if="hanziId === 'kou'">
        <path
          d="M20 44 Q60 36 100 44 Q98 92 60 92 Q22 92 20 44 Z"
          fill="#e76f51"
          stroke="#3b2a1a"
          stroke-width="3.8"
          stroke-linejoin="round"
        />
        <path d="M32 45 H88 V56 Q60 60 32 56 Z" fill="#fffdf8" stroke="#3b2a1a" stroke-width="2.4" />
        <path d="M40 84 Q60 68 80 84 Q60 92 40 84 Z" fill="#f796a8" />
      </g>

      <!-- 目: 明亮大眼睛 -->
      <g v-else-if="hanziId === 'mu_eye'">
        <path
          d="M14 60 Q60 22 106 60 Q60 98 14 60 Z"
          fill="#fffdf8"
          stroke="#3b2a1a"
          stroke-width="3.8"
          stroke-linejoin="round"
        />
        <circle cx="60" cy="60" r="20" fill="#3e8c9e" stroke="#3b2a1a" stroke-width="3.2" />
        <circle cx="60" cy="60" r="9.5" fill="#3b2a1a" />
        <circle cx="53" cy="53" r="4.5" fill="#fffdf8" />
      </g>

      <!-- 手: 招手小手 -->
      <g v-else-if="hanziId === 'shou'">
        <path
          d="M34 62 V34 A5.5 5.5 0 0 1 45 34 V54 V24 A5.5 5.5 0 0 1 56 24 V52 V22 A5.5 5.5 0 0 1 67 22 V52 V28 A5.5 5.5 0 0 1 78 28 V60 L88 52 A5.5 5.5 0 0 1 96 60 L78 86 C74 96 66 102 54 102 C38 102 32 90 34 62 Z"
          fill="#f8cfa9"
          stroke="#3b2a1a"
          stroke-width="3.4"
          stroke-linejoin="round"
        />
      </g>

      <!-- 人: 走路的人 -->
      <g v-else-if="hanziId === 'ren'">
        <circle cx="60" cy="28" r="14" fill="#f8cfa9" stroke="#3b2a1a" stroke-width="3.4" />
        <path d="M60 44 V70 M60 70 L36 102 M60 70 L84 102 M40 58 L60 52 L80 58" fill="none" stroke="#3b2a1a" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="55" cy="27" r="2.2" fill="#3b2a1a" />
        <circle cx="65" cy="27" r="2.2" fill="#3b2a1a" />
      </g>

      <!-- 大: 张开双臂说好大 -->
      <g v-else-if="hanziId === 'da'">
        <circle cx="60" cy="26" r="13" fill="#ffd166" stroke="#3b2a1a" stroke-width="3.4" />
        <path d="M18 52 H102 M60 40 V70 M60 70 L30 102 M60 70 L90 102" fill="none" stroke="#e76f51" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M18 52 H102 M60 40 V70 M60 70 L30 102 M60 70 L90 102" fill="none" stroke="#3b2a1a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
      </g>

      <!-- ===== TIER 2: 24 个生活高频字 ===== -->

      <!-- 小: 迷你小星星/小点 -->
      <g v-else-if="hanziId === 'xiao'">
        <circle cx="60" cy="60" r="16" fill="#4ec3b4" stroke="#3b2a1a" stroke-width="3.4" />
        <circle cx="28" cy="66" r="8" fill="#ffd166" stroke="#3b2a1a" stroke-width="2.8" />
        <circle cx="92" cy="66" r="8" fill="#ffd166" stroke="#3b2a1a" stroke-width="2.8" />
        <circle cx="56" cy="58" r="2" fill="#3b2a1a" />
        <circle cx="64" cy="58" r="2" fill="#3b2a1a" />
        <path d="M56 64 Q60 68 64 64" fill="none" stroke="#3b2a1a" stroke-width="2.2" stroke-linecap="round" />
      </g>

      <!-- 天: 蓝天白云太阳 -->
      <g v-else-if="hanziId === 'tian_sky'">
        <rect x="14" y="20" width="92" height="80" rx="20" fill="#8bd3f5" stroke="#3b2a1a" stroke-width="3.5" />
        <circle cx="38" cy="42" r="12" fill="#ffd166" stroke="#3b2a1a" stroke-width="2.6" />
        <path d="M46 78 H92 A12 12 0 0 0 88 56 A16 16 0 0 0 58 55 A12 12 0 0 0 46 78 Z" fill="#fffdf8" stroke="#3b2a1a" stroke-width="2.8" />
      </g>

      <!-- 土: 泥土小土坡与小芽 -->
      <g v-else-if="hanziId === 'tu_earth'">
        <path d="M16 96 Q60 48 104 96 Z" fill="#b8824c" stroke="#3b2a1a" stroke-width="3.5" stroke-linejoin="round" />
        <path d="M60 66 V40" stroke="#4d9b58" stroke-width="4.5" stroke-linecap="round" />
        <path d="M60 48 Q46 42 44 32 Q58 34 60 48 Z" fill="#7bc47f" stroke="#3b2a1a" stroke-width="2.5" />
        <path d="M60 46 Q74 40 76 30 Q62 32 60 46 Z" fill="#7bc47f" stroke="#3b2a1a" stroke-width="2.5" />
      </g>

      <!-- 石: 圆润叠石头 -->
      <g v-else-if="hanziId === 'shi'">
        <ellipse cx="58" cy="82" rx="40" ry="20" fill="#b8afa6" stroke="#3b2a1a" stroke-width="3.5" />
        <ellipse cx="64" cy="54" rx="28" ry="15" fill="#d3cbc2" stroke="#3b2a1a" stroke-width="3.4" />
        <ellipse cx="56" cy="34" rx="16" ry="10" fill="#e5dfd8" stroke="#3b2a1a" stroke-width="3" />
      </g>

      <!-- 风: 螺旋微风与飘叶 -->
      <g v-else-if="hanziId === 'feng'">
        <path d="M18 46 H74 A12 12 0 1 0 64 28" fill="none" stroke="#5ba7b3" stroke-width="5.5" stroke-linecap="round" />
        <path d="M14 66 H90 A13 13 0 1 1 80 86" fill="none" stroke="#3b8c9e" stroke-width="5.5" stroke-linecap="round" />
        <path d="M24 86 H56" fill="none" stroke="#7bc4ce" stroke-width="5" stroke-linecap="round" />
        <path d="M84 36 Q98 28 104 38 Q94 48 84 36 Z" fill="#7bc47f" stroke="#3b2a1a" stroke-width="2.4" />
      </g>

      <!-- 雪: 六角雪花 -->
      <g v-else-if="hanziId === 'xue'">
        <g stroke="#5ea7de" stroke-width="5.5" stroke-linecap="round">
          <line x1="60" y1="16" x2="60" y2="104" />
          <line x1="22" y1="38" x2="98" y2="82" />
          <line x1="98" y1="38" x2="22" y2="82" />
        </g>
        <circle cx="60" cy="60" r="11" fill="#e3f4ff" stroke="#3b2a1a" stroke-width="3" />
        <g fill="#bfe3ff" stroke="#3b2a1a" stroke-width="2.2">
          <circle cx="60" cy="20" r="5" />
          <circle cx="60" cy="100" r="5" />
          <circle cx="25" cy="40" r="5" />
          <circle cx="95" cy="80" r="5" />
          <circle cx="95" cy="40" r="5" />
          <circle cx="25" cy="80" r="5" />
        </g>
      </g>

      <!-- 星: 金色星星 -->
      <g v-else-if="hanziId === 'xing'">
        <polygon
          points="60,14 73,43 105,46 80,67 88,98 60,81 32,98 40,67 15,46 47,43"
          fill="#ffd166"
          stroke="#3b2a1a"
          stroke-width="3.5"
          stroke-linejoin="round"
        />
        <circle cx="52" cy="56" r="3" fill="#3b2a1a" />
        <circle cx="68" cy="56" r="3" fill="#3b2a1a" />
        <path d="M55 65 Q60 70 65 65" fill="none" stroke="#3b2a1a" stroke-width="2.6" stroke-linecap="round" />
      </g>

      <!-- 叶: 绿树叶 -->
      <g v-else-if="hanziId === 'ye'">
        <path
          d="M24 94 C22 44 58 20 98 22 C96 64 72 96 24 94 Z"
          fill="#6ab570"
          stroke="#3b2a1a"
          stroke-width="3.5"
          stroke-linejoin="round"
        />
        <path d="M18 100 L82 36 M48 70 V48 M64 54 H84" fill="none" stroke="#3b2a1a" stroke-width="3" stroke-linecap="round" />
      </g>

      <!-- 果: 红苹果 -->
      <g v-else-if="hanziId === 'guo'">
        <path d="M60 32 Q62 18 72 16" fill="none" stroke="#6f4628" stroke-width="4.5" stroke-linecap="round" />
        <path d="M64 26 Q80 14 88 26 Q74 34 64 26 Z" fill="#6ab570" stroke="#3b2a1a" stroke-width="2.6" />
        <path
          d="M60 36 C42 26 22 42 24 68 C26 92 44 104 60 98 C76 104 94 92 96 68 C98 42 78 26 60 36 Z"
          fill="#e7624c"
          stroke="#3b2a1a"
          stroke-width="3.5"
        />
        <ellipse cx="42" cy="54" rx="5" ry="11" transform="rotate(-18 42 54)" fill="#fffdf8" opacity="0.55" />
      </g>

      <!-- 瓜: 西瓜块 -->
      <g v-else-if="hanziId === 'gua'">
        <path d="M16 42 A46 46 0 0 0 104 42 Z" fill="#4d9b58" stroke="#3b2a1a" stroke-width="3.5" stroke-linejoin="round" />
        <path d="M24 42 A38 38 0 0 0 96 42 Z" fill="#fff5df" />
        <path d="M28 42 A34 34 0 0 0 92 42 Z" fill="#ee6666" stroke="#3b2a1a" stroke-width="2.4" />
        <g fill="#3b2a1a">
          <ellipse cx="46" cy="54" rx="2.5" ry="4" />
          <ellipse cx="60" cy="62" rx="2.5" ry="4" />
          <ellipse cx="74" cy="54" rx="2.5" ry="4" />
        </g>
      </g>

      <!-- 米: 一碗白米饭 -->
      <g v-else-if="hanziId === 'mi'">
        <path d="M24 62 Q60 22 96 62 Z" fill="#fffdf8" stroke="#3b2a1a" stroke-width="3.4" />
        <path d="M18 60 H102 A42 36 0 0 1 18 60 Z" fill="#f4a261" stroke="#3b2a1a" stroke-width="3.5" stroke-linejoin="round" />
        <rect x="44" y="92" width="32" height="9" rx="4" fill="#d88240" stroke="#3b2a1a" stroke-width="3" />
        <path d="M46 28 Q42 20 48 14 M62 24 Q58 16 64 10 M76 28 Q72 20 78 14" fill="none" stroke="#c89b68" stroke-width="2.8" stroke-linecap="round" />
      </g>

      <!-- 猫: 小猫咪 -->
      <g v-else-if="hanziId === 'mao'">
        <polygon points="28,50 32,20 52,36" fill="#f6b26b" stroke="#3b2a1a" stroke-width="3.4" stroke-linejoin="round" />
        <polygon points="92,50 88,20 68,36" fill="#f6b26b" stroke="#3b2a1a" stroke-width="3.4" stroke-linejoin="round" />
        <ellipse cx="60" cy="64" rx="34" ry="30" fill="#f6b26b" stroke="#3b2a1a" stroke-width="3.5" />
        <circle cx="46" cy="60" r="3.6" fill="#3b2a1a" />
        <circle cx="74" cy="60" r="3.6" fill="#3b2a1a" />
        <polygon points="56,66 64,66 60,72" fill="#e76f51" />
        <path d="M18 64 L36 66 M18 74 L36 72 M102 64 L84 66 M102 74 L84 72" stroke="#3b2a1a" stroke-width="2.6" stroke-linecap="round" />
      </g>

      <!-- 狗: 小狗狗 -->
      <g v-else-if="hanziId === 'gou'">
        <ellipse cx="26" cy="64" rx="12" ry="24" transform="rotate(14 26 64)" fill="#a67142" stroke="#3b2a1a" stroke-width="3.2" />
        <ellipse cx="94" cy="64" rx="12" ry="24" transform="rotate(-14 94 64)" fill="#a67142" stroke="#3b2a1a" stroke-width="3.2" />
        <circle cx="60" cy="60" r="31" fill="#e3b27c" stroke="#3b2a1a" stroke-width="3.5" />
        <ellipse cx="60" cy="70" rx="14" ry="11" fill="#fff5e4" />
        <circle cx="48" cy="54" r="3.5" fill="#3b2a1a" />
        <circle cx="72" cy="54" r="3.5" fill="#3b2a1a" />
        <ellipse cx="60" cy="66" rx="5.5" ry="4" fill="#3b2a1a" />
        <path d="M56 76 Q60 84 64 76" fill="#f38b70" stroke="#3b2a1a" stroke-width="2.4" />
      </g>

      <!-- 兔: 小白兔 -->
      <g v-else-if="hanziId === 'tu_rabbit'">
        <ellipse cx="44" cy="34" rx="10" ry="24" transform="rotate(-8 44 34)" fill="#fffdf8" stroke="#3b2a1a" stroke-width="3.4" />
        <ellipse cx="76" cy="34" rx="10" ry="24" transform="rotate(8 76 34)" fill="#fffdf8" stroke="#3b2a1a" stroke-width="3.4" />
        <ellipse cx="44" cy="36" rx="4.5" ry="15" transform="rotate(-8 44 36)" fill="#f9b5c4" />
        <ellipse cx="76" cy="36" rx="4.5" ry="15" transform="rotate(8 76 36)" fill="#f9b5c4" />
        <circle cx="60" cy="74" r="28" fill="#fffdf8" stroke="#3b2a1a" stroke-width="3.5" />
        <circle cx="49" cy="70" r="3.4" fill="#3b2a1a" />
        <circle cx="71" cy="70" r="3.4" fill="#3b2a1a" />
        <circle cx="60" cy="77" r="3" fill="#f38b70" />
      </g>

      <!-- 熊: 小棕熊 -->
      <g v-else-if="hanziId === 'xiong'">
        <circle cx="32" cy="36" r="13" fill="#b87c4b" stroke="#3b2a1a" stroke-width="3.4" />
        <circle cx="88" cy="36" r="13" fill="#b87c4b" stroke="#3b2a1a" stroke-width="3.4" />
        <circle cx="32" cy="36" r="6" fill="#e6be94" />
        <circle cx="88" cy="36" r="6" fill="#e6be94" />
        <circle cx="60" cy="64" r="33" fill="#c98d56" stroke="#3b2a1a" stroke-width="3.5" />
        <ellipse cx="60" cy="74" rx="15" ry="12" fill="#f5dec0" stroke="#3b2a1a" stroke-width="2.4" />
        <circle cx="46" cy="58" r="3.6" fill="#3b2a1a" />
        <circle cx="74" cy="58" r="3.6" fill="#3b2a1a" />
        <ellipse cx="60" cy="70" rx="5.5" ry="4" fill="#3b2a1a" />
      </g>

      <!-- 船: 小帆船 -->
      <g v-else-if="hanziId === 'chuan'">
        <line x1="58" y1="20" x2="58" y2="74" stroke="#3b2a1a" stroke-width="4" stroke-linecap="round" />
        <polygon points="60,22 94,64 60,64" fill="#f4a261" stroke="#3b2a1a" stroke-width="3.2" stroke-linejoin="round" />
        <polygon points="56,30 30,64 56,64" fill="#fffdf8" stroke="#3b2a1a" stroke-width="3.2" stroke-linejoin="round" />
        <path d="M18 72 H102 L90 94 H30 Z" fill="#e76f51" stroke="#3b2a1a" stroke-width="3.4" stroke-linejoin="round" />
        <path d="M14 102 Q34 94 54 102 T94 102" fill="none" stroke="#4ea3d1" stroke-width="4.5" stroke-linecap="round" />
      </g>

      <!-- 车: 玩具小汽车 -->
      <g v-else-if="hanziId === 'che'">
        <path d="M32 54 L44 32 H76 L88 54 Z" fill="#bfe8f7" stroke="#3b2a1a" stroke-width="3.4" stroke-linejoin="round" />
        <rect x="16" y="52" width="88" height="32" rx="12" fill="#e76f51" stroke="#3b2a1a" stroke-width="3.5" />
        <circle cx="36" cy="86" r="13" fill="#4d4745" stroke="#3b2a1a" stroke-width="3.4" />
        <circle cx="84" cy="86" r="13" fill="#4d4745" stroke="#3b2a1a" stroke-width="3.4" />
        <circle cx="36" cy="86" r="5" fill="#fffdf8" />
        <circle cx="84" cy="86" r="5" fill="#fffdf8" />
      </g>

      <!-- 书: 打开的绘本 -->
      <g v-else-if="hanziId === 'shu'">
        <path d="M16 32 Q38 24 60 36 V92 Q38 82 16 90 Z" fill="#fffdf8" stroke="#3b2a1a" stroke-width="3.4" stroke-linejoin="round" />
        <path d="M104 32 Q82 24 60 36 V92 Q82 82 104 90 Z" fill="#fff5e0" stroke="#3b2a1a" stroke-width="3.4" stroke-linejoin="round" />
        <path d="M26 48 H48 M26 60 H48 M26 72 H44 M72 48 H94 M72 60 H94 M72 72 H88" stroke="#2a9d8f" stroke-width="3.2" stroke-linecap="round" />
      </g>

      <!-- 家: 温暖小屋 -->
      <g v-else-if="hanziId === 'jia'">
        <polygon points="14,56 60,18 106,56" fill="#e76f51" stroke="#3b2a1a" stroke-width="3.5" stroke-linejoin="round" />
        <rect x="26" y="54" width="68" height="48" rx="6" fill="#fff2d6" stroke="#3b2a1a" stroke-width="3.5" />
        <rect x="50" y="70" width="20" height="32" rx="4" fill="#c98d56" stroke="#3b2a1a" stroke-width="3" />
        <path d="M60 36 C56 31 49 34 52 40 L60 47 L68 40 C71 34 64 31 60 36 Z" fill="#ffd166" stroke="#3b2a1a" stroke-width="2" />
      </g>

      <!-- 爸: 微笑爸爸 -->
      <g v-else-if="hanziId === 'ba'">
        <circle cx="60" cy="60" r="34" fill="#f8cfa9" stroke="#3b2a1a" stroke-width="3.5" />
        <path d="M28 52 C30 26 90 26 92 52 C82 40 38 40 28 52 Z" fill="#4a382c" stroke="#3b2a1a" stroke-width="3" />
        <circle cx="47" cy="58" r="3.4" fill="#3b2a1a" />
        <circle cx="73" cy="58" r="3.4" fill="#3b2a1a" />
        <rect x="37" y="50" width="20" height="15" rx="6" fill="none" stroke="#3b2a1a" stroke-width="2.6" />
        <rect x="63" y="50" width="20" height="15" rx="6" fill="none" stroke="#3b2a1a" stroke-width="2.6" />
        <line x1="57" y1="57" x2="63" y2="57" stroke="#3b2a1a" stroke-width="2.6" />
        <path d="M48 76 Q60 85 72 76" fill="none" stroke="#3b2a1a" stroke-width="3" stroke-linecap="round" />
      </g>

      <!-- 妈: 微笑妈妈 -->
      <g v-else-if="hanziId === 'ma_mom'">
        <path d="M24 88 C20 44 32 22 60 22 C88 22 100 44 96 88 Z" fill="#5b3e2b" stroke="#3b2a1a" stroke-width="3.4" />
        <circle cx="60" cy="62" r="29" fill="#f8cfa9" stroke="#3b2a1a" stroke-width="3.4" />
        <path d="M34 52 Q60 36 86 52" fill="none" stroke="#5b3e2b" stroke-width="7" stroke-linecap="round" />
        <circle cx="49" cy="62" r="3.2" fill="#3b2a1a" />
        <circle cx="71" cy="62" r="3.2" fill="#3b2a1a" />
        <circle cx="42" cy="70" r="4" fill="#f38b70" opacity="0.6" />
        <circle cx="78" cy="70" r="4" fill="#f38b70" opacity="0.6" />
        <path d="M51 74 Q60 82 69 74" fill="none" stroke="#3b2a1a" stroke-width="2.8" stroke-linecap="round" />
      </g>

      <!-- 我: 挥手小朋友 -->
      <g v-else-if="hanziId === 'wo'">
        <circle cx="60" cy="40" r="21" fill="#f8cfa9" stroke="#3b2a1a" stroke-width="3.4" />
        <path d="M40 38 Q60 18 80 38" fill="#4a382c" stroke="#3b2a1a" stroke-width="3" />
        <circle cx="53" cy="42" r="2.8" fill="#3b2a1a" />
        <circle cx="67" cy="42" r="2.8" fill="#3b2a1a" />
        <path d="M54 50 Q60 55 66 50" fill="none" stroke="#3b2a1a" stroke-width="2.5" stroke-linecap="round" />
        <path d="M36 98 L44 64 H76 L84 98 Z" fill="#3eb8a9" stroke="#3b2a1a" stroke-width="3.4" stroke-linejoin="round" />
        <path d="M78 72 L98 48" stroke="#f8cfa9" stroke-width="9" stroke-linecap="round" />
        <path d="M78 72 L98 48" stroke="#3b2a1a" stroke-width="3" stroke-linecap="round" />
      </g>

      <!-- 女: 扎蝴蝶结小女孩 -->
      <g v-else-if="hanziId === 'nv'">
        <circle cx="28" cy="44" r="11" fill="#5b3e2b" stroke="#3b2a1a" stroke-width="3" />
        <circle cx="92" cy="44" r="11" fill="#5b3e2b" stroke="#3b2a1a" stroke-width="3" />
        <circle cx="34" cy="36" r="5" fill="#f78da7" stroke="#3b2a1a" stroke-width="2" />
        <circle cx="86" cy="36" r="5" fill="#f78da7" stroke="#3b2a1a" stroke-width="2" />
        <circle cx="60" cy="60" r="30" fill="#f8cfa9" stroke="#3b2a1a" stroke-width="3.5" />
        <path d="M32 52 Q60 32 88 52" fill="#5b3e2b" stroke="#3b2a1a" stroke-width="3" />
        <circle cx="49" cy="62" r="3.2" fill="#3b2a1a" />
        <circle cx="71" cy="62" r="3.2" fill="#3b2a1a" />
        <path d="M52 74 Q60 81 68 74" fill="none" stroke="#3b2a1a" stroke-width="2.8" stroke-linecap="round" />
      </g>

      <!-- 心: 暖暖红心 -->
      <g v-else-if="hanziId === 'xin'">
        <path
          d="M60 98 C24 72 16 52 22 36 C28 20 48 20 60 36 C72 20 92 20 98 36 C104 52 96 72 60 98 Z"
          fill="#eb646b"
          stroke="#3b2a1a"
          stroke-width="3.6"
          stroke-linejoin="round"
        />
        <ellipse cx="40" cy="44" rx="5" ry="10" transform="rotate(-28 40 44)" fill="#fffdf8" opacity="0.5" />
      </g>

      <!-- ===== TIER 3: 12 个颜色、方位与动作 ===== -->

      <!-- 红: 红色画笔颜料 -->
      <g v-else-if="hanziId === 'hong'">
        <circle cx="60" cy="60" r="36" fill="#e54d42" stroke="#3b2a1a" stroke-width="3.6" />
        <circle cx="44" cy="44" r="9" fill="#ff9a8b" opacity="0.65" />
        <circle cx="88" cy="28" r="8" fill="#e54d42" stroke="#3b2a1a" stroke-width="2.8" />
        <circle cx="96" cy="44" r="5" fill="#e54d42" stroke="#3b2a1a" stroke-width="2.4" />
      </g>

      <!-- 黄: 黄色颜料 -->
      <g v-else-if="hanziId === 'huang'">
        <circle cx="60" cy="60" r="36" fill="#ffd147" stroke="#3b2a1a" stroke-width="3.6" />
        <circle cx="44" cy="44" r="9" fill="#fff7cc" opacity="0.8" />
        <circle cx="88" cy="28" r="8" fill="#ffd147" stroke="#3b2a1a" stroke-width="2.8" />
        <circle cx="96" cy="44" r="5" fill="#ffd147" stroke="#3b2a1a" stroke-width="2.4" />
      </g>

      <!-- 蓝: 蓝色颜料 -->
      <g v-else-if="hanziId === 'lan'">
        <circle cx="60" cy="60" r="36" fill="#3f94d6" stroke="#3b2a1a" stroke-width="3.6" />
        <circle cx="44" cy="44" r="9" fill="#a8dcff" opacity="0.7" />
        <circle cx="88" cy="28" r="8" fill="#3f94d6" stroke="#3b2a1a" stroke-width="2.8" />
        <circle cx="96" cy="44" r="5" fill="#3f94d6" stroke="#3b2a1a" stroke-width="2.4" />
      </g>

      <!-- 绿: 绿色颜料 -->
      <g v-else-if="hanziId === 'lv'">
        <circle cx="60" cy="60" r="36" fill="#52ad5e" stroke="#3b2a1a" stroke-width="3.6" />
        <circle cx="44" cy="44" r="9" fill="#b4ebb8" opacity="0.7" />
        <circle cx="88" cy="28" r="8" fill="#52ad5e" stroke="#3b2a1a" stroke-width="2.8" />
        <circle cx="96" cy="44" r="5" fill="#52ad5e" stroke="#3b2a1a" stroke-width="2.4" />
      </g>

      <!-- 白: 洁白颜料 -->
      <g v-else-if="hanziId === 'bai'">
        <circle cx="60" cy="60" r="36" fill="#ffffff" stroke="#3b2a1a" stroke-width="3.6" />
        <path d="M40 46 Q48 36 60 38" fill="none" stroke="#d8e5ee" stroke-width="5" stroke-linecap="round" />
        <circle cx="88" cy="28" r="8" fill="#ffffff" stroke="#3b2a1a" stroke-width="2.8" />
      </g>

      <!-- 黑: 乌黑颜料 -->
      <g v-else-if="hanziId === 'hei'">
        <circle cx="60" cy="60" r="36" fill="#332e2c" stroke="#3b2a1a" stroke-width="3.6" />
        <circle cx="45" cy="45" r="7" fill="#726a67" opacity="0.65" />
        <circle cx="88" cy="28" r="8" fill="#332e2c" stroke="#3b2a1a" stroke-width="2.8" />
      </g>

      <!-- 上: 向上小箭头+木桌 -->
      <g v-else-if="hanziId === 'shang'">
        <rect x="20" y="76" width="80" height="16" rx="6" fill="#c98d56" stroke="#3b2a1a" stroke-width="3.4" />
        <polygon points="60,18 86,48 70,48 70,70 50,70 50,48 34,48" fill="#3eb8a9" stroke="#3b2a1a" stroke-width="3.4" stroke-linejoin="round" />
      </g>

      <!-- 下: 向下小箭头+木桌 -->
      <g v-else-if="hanziId === 'xia'">
        <rect x="20" y="24" width="80" height="16" rx="6" fill="#c98d56" stroke="#3b2a1a" stroke-width="3.4" />
        <polygon points="60,102 86,72 70,72 70,48 50,48 50,72 34,72" fill="#e76f51" stroke="#3b2a1a" stroke-width="3.4" stroke-linejoin="round" />
      </g>

      <!-- 多: 很多果子 -->
      <g v-else-if="hanziId === 'duo'">
        <g stroke="#3b2a1a" stroke-width="3">
          <circle cx="36" cy="40" r="14" fill="#f27a54" />
          <circle cx="68" cy="36" r="14" fill="#ffd166" />
          <circle cx="86" cy="64" r="14" fill="#7bc47f" />
          <circle cx="54" cy="66" r="14" fill="#f27a54" />
          <circle cx="30" cy="78" r="14" fill="#ffd166" />
          <circle cx="68" cy="90" r="14" fill="#4ec3b4" />
        </g>
      </g>

      <!-- 少: 只有一颗果子 -->
      <g v-else-if="hanziId === 'shao'">
        <ellipse cx="60" cy="84" rx="40" ry="14" fill="#f3dfc2" stroke="#3b2a1a" stroke-width="3.4" />
        <circle cx="60" cy="60" r="17" fill="#f27a54" stroke="#3b2a1a" stroke-width="3.4" />
        <path d="M60 43 Q64 33 72 34" fill="none" stroke="#4d9b58" stroke-width="3.6" stroke-linecap="round" />
      </g>

      <!-- 吃: 勺子与饭碗 -->
      <g v-else-if="hanziId === 'chi'">
        <ellipse cx="80" cy="32" rx="14" ry="10" transform="rotate(-25 80 32)" fill="#e8e2da" stroke="#3b2a1a" stroke-width="3" />
        <line x1="68" y1="40" x2="36" y2="66" stroke="#c98d56" stroke-width="6.5" stroke-linecap="round" />
        <path d="M22 66 H98 A38 32 0 0 1 22 66 Z" fill="#4ec3b4" stroke="#3b2a1a" stroke-width="3.5" stroke-linejoin="round" />
      </g>

      <!-- 看: 手搭凉棚看远方 -->
      <g v-else-if="hanziId === 'kan'">
        <path d="M22 46 Q56 26 98 40 Q86 54 58 50 Q34 52 22 46 Z" fill="#f8cfa9" stroke="#3b2a1a" stroke-width="3.2" stroke-linejoin="round" />
        <path d="M24 78 Q60 52 96 78 Q60 104 24 78 Z" fill="#fffdf8" stroke="#3b2a1a" stroke-width="3.5" stroke-linejoin="round" />
        <circle cx="60" cy="78" r="13" fill="#3e8c9e" stroke="#3b2a1a" stroke-width="3" />
        <circle cx="60" cy="78" r="6" fill="#3b2a1a" />
      </g>

      <!-- ===== 描字基础计数小图：一、二、三、十 ===== -->

      <!-- 一: 1 朵盛开的小莲花 -->
      <g v-else-if="hanziId === 'yi'">
        <ellipse cx="60" cy="92" rx="38" ry="12" fill="#82c4ab" stroke="#223433" stroke-width="2.8" />
        <path d="M60 88 C42 74 34 52 44 38 C52 48 56 58 60 66 C64 58 68 48 76 38 C86 52 78 74 60 88 Z" fill="#f7b6bd" stroke="#223433" stroke-width="2.6" stroke-linejoin="round" />
        <path d="M60 84 C32 80 22 64 30 50 C42 54 52 66 60 84 Z" fill="#fad2d6" stroke="#223433" stroke-width="2.4" stroke-linejoin="round" />
        <path d="M60 84 C88 80 98 64 90 50 C78 54 68 66 60 84 Z" fill="#fad2d6" stroke="#223433" stroke-width="2.4" stroke-linejoin="round" />
        <path d="M60 22 C72 40 72 68 60 86 C48 68 48 40 60 22 Z" fill="#f398a3" stroke="#223433" stroke-width="2.8" stroke-linejoin="round" />
        <circle cx="60" cy="54" r="6" fill="#f8d264" stroke="#223433" stroke-width="2" />
      </g>

      <!-- 二: 2 只春燕小鸟并排 -->
      <g v-else-if="hanziId === 'er'">
        <path d="M16 90 Q60 80 104 90" fill="none" stroke="#6ea596" stroke-width="4.5" stroke-linecap="round" />
        <!-- 左小鸟 -->
        <g transform="translate(36 58)">
          <ellipse cx="0" cy="8" rx="17" ry="13" fill="#63c2b3" stroke="#223433" stroke-width="2.8" />
          <circle cx="9" cy="-4" r="10" fill="#7fd3c5" stroke="#223433" stroke-width="2.6" />
          <polygon points="18,-6 25,-3 18,0" fill="#f2a93b" stroke="#223433" stroke-width="1.8" stroke-linejoin="round" />
          <circle cx="11" cy="-6" r="2.2" fill="#223433" />
          <path d="M-15 8 L-24 2 L-21 12 Z" fill="#3a9d8f" stroke="#223433" stroke-width="2" stroke-linejoin="round" />
        </g>
        <!-- 右小鸟 -->
        <g transform="translate(84 58) scale(-1 1)">
          <ellipse cx="0" cy="8" rx="17" ry="13" fill="#f49d8d" stroke="#223433" stroke-width="2.8" />
          <circle cx="9" cy="-4" r="10" fill="#f9beb3" stroke="#223433" stroke-width="2.6" />
          <polygon points="18,-6 25,-3 18,0" fill="#f2a93b" stroke="#223433" stroke-width="1.8" stroke-linejoin="round" />
          <circle cx="11" cy="-6" r="2.2" fill="#223433" />
          <path d="M-15 8 L-24 2 L-21 12 Z" fill="#d96a57" stroke="#223433" stroke-width="2" stroke-linejoin="round" />
        </g>
      </g>

      <!-- 三: 3 条游动的小锦鲤 -->
      <g v-else-if="hanziId === 'san'">
        <g transform="translate(60 28)">
          <ellipse cx="-2" cy="0" rx="19" ry="10" fill="#e66d5a" stroke="#223433" stroke-width="2.4" />
          <polygon points="15,0 26,-9 26,9" fill="#f6a89a" stroke="#223433" stroke-width="2.2" stroke-linejoin="round" />
          <circle cx="-11" cy="-2" r="2.2" fill="#223433" />
        </g>
        <g transform="translate(56 60)">
          <ellipse cx="2" cy="0" rx="19" ry="10" fill="#f1b444" stroke="#223433" stroke-width="2.4" />
          <polygon points="-15,0 -26,-9 -26,9" fill="#fae08c" stroke="#223433" stroke-width="2.2" stroke-linejoin="round" />
          <circle cx="11" cy="-2" r="2.2" fill="#223433" />
        </g>
        <g transform="translate(62 92)">
          <ellipse cx="-2" cy="0" rx="19" ry="10" fill="#46ab9d" stroke="#223433" stroke-width="2.4" />
          <polygon points="15,0 26,-9 26,9" fill="#92ded3" stroke="#223433" stroke-width="2.2" stroke-linejoin="round" />
          <circle cx="-11" cy="-2" r="2.2" fill="#223433" />
        </g>
      </g>

      <!-- 十: 10 颗排列整齐的金星星（两行 5+5） -->
      <g v-else-if="hanziId === 'shi_ten'">
        <g
          v-for="(pt, idx) in [
            [20, 42], [40, 42], [60, 42], [80, 42], [100, 42],
            [20, 78], [40, 78], [60, 78], [80, 78], [100, 78],
          ]"
          :key="idx"
          :transform="`translate(${pt[0]} ${pt[1]})`"
        >
          <polygon
            points="0,-10 2.9,-3.3 10,-2.6 4.6,2.1 6.2,9 0,5.3 -6.2,9 -4.6,2.1 -10,-2.6 -2.9,-3.3"
            :fill="idx < 5 ? '#f8cf5c' : '#f29f6d'"
            stroke="#223433"
            stroke-width="1.8"
            stroke-linejoin="round"
          />
        </g>
      </g>

      <!-- 四: 4 片翡翠四叶草 -->
      <g v-else-if="hanziId === 'si_num'">
        <g stroke="#223433" stroke-width="2.6" stroke-linejoin="round">
          <ellipse cx="44" cy="44" rx="17" ry="15" transform="rotate(-35 44 44)" fill="#78c493" />
          <ellipse cx="76" cy="44" rx="17" ry="15" transform="rotate(35 76 44)" fill="#5db380" />
          <ellipse cx="44" cy="74" rx="17" ry="15" transform="rotate(35 44 74)" fill="#5db380" />
          <ellipse cx="76" cy="74" rx="17" ry="15" transform="rotate(-35 76 74)" fill="#78c493" />
        </g>
        <circle cx="60" cy="59" r="7" fill="#f8d264" stroke="#223433" stroke-width="2.2" />
        <path d="M60 72 Q62 94 74 104" fill="none" stroke="#3f8b5d" stroke-width="4" stroke-linecap="round" />
      </g>

      <!-- 五: 5 瓣桃花 -->
      <g v-else-if="hanziId === 'wu_num'">
        <g fill="#f7a8b4" stroke="#223433" stroke-width="2.6">
          <circle cx="60" cy="30" r="15" />
          <circle cx="88" cy="50" r="15" />
          <circle cx="77" cy="83" r="15" />
          <circle cx="43" cy="83" r="15" />
          <circle cx="32" cy="50" r="15" />
        </g>
        <circle cx="60" cy="59" r="12" fill="#fae084" stroke="#223433" stroke-width="2.4" />
      </g>

      <!-- 六: 6 颗清透小雨滴（3+3） -->
      <g v-else-if="hanziId === 'liu_num'">
        <g
          v-for="(pt, idx) in [
            [30, 40], [60, 40], [90, 40],
            [30, 80], [60, 80], [90, 80],
          ]"
          :key="idx"
          :transform="`translate(${pt[0]} ${pt[1]})`"
        >
          <path
            d="M0,-14 Q11,0 10,8 A10,10 0 1 1 -10,8 Q-11,0 0,-14 Z"
            :fill="idx < 3 ? '#7ac7e3' : '#58b0d6'"
            stroke="#223433"
            stroke-width="2.2"
            stroke-linejoin="round"
          />
          <circle cx="-3" cy="5" r="2.2" fill="#fffdf8" opacity="0.85" />
        </g>
      </g>

      <!-- 七: 7 颗彩虹小星（弧形排列） -->
      <g v-else-if="hanziId === 'qi_num'">
        <g
          v-for="(pt, idx) in [
            [18, 76, '#e56d5c'],
            [31, 52, '#f29f4b'],
            [45, 36, '#f6cf56'],
            [60, 30, '#6bbf7b'],
            [75, 36, '#4cb8b0'],
            [89, 52, '#5a9ed6'],
            [102, 76, '#9c84cf'],
          ]"
          :key="idx"
          :transform="`translate(${pt[0]} ${pt[1]})`"
        >
          <polygon
            points="0,-10 2.9,-3.3 10,-2.6 4.6,2.1 6.2,9 0,5.3 -6.2,9 -4.6,2.1 -10,-2.6 -2.9,-3.3"
            :fill="pt[2]"
            stroke="#223433"
            stroke-width="1.8"
            stroke-linejoin="round"
          />
        </g>
      </g>

      <!-- 八: 8 颗青玉莲子（4+4） -->
      <g v-else-if="hanziId === 'ba_num'">
        <g
          v-for="(pt, idx) in [
            [24, 42], [48, 42], [72, 42], [96, 42],
            [24, 78], [48, 78], [72, 78], [96, 78],
          ]"
          :key="idx"
          :transform="`translate(${pt[0]} ${pt[1]})`"
        >
          <circle
            cx="0"
            cy="0"
            r="10.5"
            :fill="idx % 2 === 0 ? '#6fc2b3' : '#f2b863'"
            stroke="#223433"
            stroke-width="2.2"
          />
          <circle cx="-3" cy="-3" r="2.6" fill="#fffdf8" opacity="0.7" />
        </g>
      </g>

      <!-- 九: 9 朵小灯笼圆点（3×3） -->
      <g v-else-if="hanziId === 'jiu_num'">
        <g
          v-for="(pt, idx) in [
            [28, 28], [60, 28], [92, 28],
            [28, 60], [60, 60], [92, 60],
            [28, 92], [60, 92], [92, 92],
          ]"
          :key="idx"
          :transform="`translate(${pt[0]} ${pt[1]})`"
        >
          <circle
            cx="0"
            cy="0"
            r="11"
            :fill="idx % 3 === 0 ? '#ea7a68' : idx % 3 === 1 ? '#f5c758' : '#65bba8'"
            stroke="#223433"
            stroke-width="2.2"
          />
          <circle cx="-3" cy="-3" r="2.5" fill="#fffdf8" opacity="0.72" />
        </g>
      </g>

      <!-- 扩展字库：水彩宣纸圆章小插图 -->
      <g v-else-if="entry?.emoji">
        <circle cx="60" cy="60" r="46" :fill="entry.accent" opacity="0.16" />
        <circle cx="60" cy="60" r="38" fill="#fffdf8" :stroke="entry.accent" stroke-width="2.6" stroke-dasharray="5 3" opacity="0.92" />
        <circle cx="24" cy="26" r="3.4" :fill="entry.accent" opacity="0.55" />
        <circle cx="96" cy="92" r="4" :fill="entry.accent" opacity="0.45" />
        <circle cx="94" cy="28" r="2.5" fill="#e6b84c" opacity="0.75" />
        <text
          x="60"
          y="64"
          text-anchor="middle"
          dominant-baseline="central"
          font-size="48"
        >{{ entry.emoji }}</text>
      </g>

      <!-- 兜底图标 -->
      <g v-else>
        <circle cx="60" cy="60" r="34" fill="#e6f2ed" stroke="#496662" stroke-width="3" />
      </g>
    </svg>

    <!-- 「象形魔术窗」按需叠加的象形汉字轮廓透视层 -->
    <span v-if="showMorph && entry" class="morph-char" aria-hidden="true">{{ entry.char }}</span>
  </div>
</template>

<style scoped>
.art-wrap {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
}

.art-svg {
  width: 100%;
  height: 100%;
  display: block;
  transition:
    opacity 0.35s ease,
    transform 0.35s ease;
}

.art-wrap.morphing .art-svg {
  opacity: 0.28;
  transform: scale(0.92);
}

.morph-char {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-family: var(--font-hanzi);
  font-size: 4.3rem;
  font-weight: 800;
  line-height: 1;
  color: rgba(42, 157, 143, 0.88);
  text-shadow:
    0 2px 0 #fffdf8,
    0 4px 12px rgba(42, 157, 143, 0.22);
  pointer-events: none;
  animation: morph-in 0.36s cubic-bezier(0.22, 1.2, 0.36, 1);
}

@keyframes morph-in {
  from {
    opacity: 0;
    transform: scale(0.76);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
</style>
