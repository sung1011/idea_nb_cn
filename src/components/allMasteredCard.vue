<script setup lang="ts">
import type { BankScope } from '../data/hanziBank'
import type { PlayKind } from '../logic/playKind'

defineProps<{
  play: PlayKind
  bankScope: BankScope
  masteredCount: number
}>()

const emit = defineEmits<{
  manageMastered: []
  reviewAll: []
  openSettings: []
}>()
</script>

<template>
  <section class="all-mastered" data-all-mastered>
    <div class="trophy" aria-hidden="true">🎓</div>
    <h2 class="title">太厉害啦！这个玩法的字都学会啦！</h2>
    <p class="desc">
      当前已毕业 {{ masteredCount }} 个字。可以放回部分字继续练，或者直接全字巩固玩一局！
    </p>
    <p v-if="(play === 'sand' || play === 'fish') && bankScope !== 'all'" class="scope-tip">
      小提示：也可以去「设置」把识字范围扩大到更高分册或全部 150 字，解锁更多新字哦。
    </p>

    <div class="actions">
      <button type="button" class="btn primary" data-review-all-btn @click="emit('reviewAll')">
        🔄 全字巩固玩一局
      </button>
      <button type="button" class="btn" data-manage-mastered-btn @click="emit('manageMastered')">
        🎓 管理已学会的字
      </button>
      <button
        v-if="(play === 'sand' || play === 'fish') && bankScope !== 'all'"
        type="button"
        class="btn ghost"
        @click="emit('openSettings')"
      >
        ⚙️ 扩大识字范围
      </button>
    </div>
  </section>
</template>

<style scoped>
.all-mastered {
  display: grid;
  justify-items: center;
  gap: 10px;
  padding: 24px 18px 22px;
  border: 2px solid var(--line-paper);
  border-radius: 26px;
  background:
    radial-gradient(ellipse 80% 45% at 50% 0%, rgba(255, 255, 255, 0.85) 0%, transparent 72%),
    linear-gradient(180deg, #fffefb 0%, #eaf4ef 100%);
  box-shadow: var(--bevel-wood);
  text-align: center;
}

.trophy {
  font-size: 3.1rem;
  line-height: 1;
}

.title {
  margin: 0;
  font-family: var(--font-hanzi);
  font-size: 1.32rem;
  font-weight: 800;
  color: var(--ink);
}

.desc,
.scope-tip {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--muted);
  max-width: 24rem;
}

.scope-tip {
  color: var(--teal-dark);
}

.actions {
  display: grid;
  gap: 10px;
  width: min(19rem, 100%);
  margin-top: 6px;
}

.btn {
  min-height: 48px;
  padding: 8px 16px 9px;
  border: 1.8px solid var(--line-paper);
  border-radius: 16px;
  background: linear-gradient(180deg, #fffefb 0%, #f1f7f4 100%);
  box-shadow: var(--bevel-paper);
  font-size: 0.98rem;
  font-weight: 800;
  color: var(--ink);
}

.btn:active {
  transform: translateY(2px);
}

.btn.primary {
  border-color: #1f6f64;
  background: linear-gradient(180deg, #43a496 0%, #2b8679 100%);
  color: #fffdf8;
  box-shadow: var(--bevel-teal);
}

.btn.ghost {
  background: rgba(252, 251, 246, 0.88);
}
</style>
