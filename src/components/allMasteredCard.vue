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
      小提示：也可以去「设置」把识字范围扩大到 48 字或 60 字，解锁更多新字哦。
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
  border: 3px solid var(--line);
  border-radius: 28px;
  background: linear-gradient(180deg, #fffdf8 0%, #f6e2be 100%);
  box-shadow: var(--bevel-wood);
  text-align: center;
}

.trophy {
  font-size: 3.2rem;
  line-height: 1;
}

.title {
  margin: 0;
  font-size: 1.24rem;
  font-weight: 800;
  color: var(--ink);
}

.desc,
.scope-tip {
  margin: 0;
  font-size: 0.94rem;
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
  min-height: 50px;
  padding: 8px 16px 10px;
  border: 2.5px solid var(--line);
  border-radius: 18px;
  background: linear-gradient(180deg, #fffdf9 0%, #f6e4c8 100%);
  box-shadow: inset 0 2px 0 #ffffff, 0 4px 0 #9f7952;
  font-size: 1rem;
  font-weight: 800;
}

.btn:active {
  transform: translateY(2px);
}

.btn.primary {
  background: linear-gradient(180deg, #3bb8a8 0%, #269284 100%);
  color: #fffdf8;
  box-shadow: var(--bevel-teal);
}

.btn.ghost {
  background: rgba(255, 253, 248, 0.8);
}
</style>
