<template>
  <div class="range-bar">
    <button :aria-label="'开始' + unit + start" @click="$emit('start')">{{ start }}</button>
    <span>至</span>
    <button :aria-label="'结束' + unit + end" @click="$emit('end')">{{ end }}</button>
    <button class="submit" @click="$emit('apply')">查询</button>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{start?:string; end?:string; unit?:string}>(), {unit:'日期'})
defineEmits(['start','end','apply'])
</script>

<style scoped>
.range-bar {display:grid;grid-template-columns:1fr auto 1fr auto;align-items:center;gap:5px;font-size:13px;color:#39584d;font-variant-numeric:tabular-nums}
button {min-height:42px;padding:0 4px;background:var(--canvas);color:#214e42;border-radius:12px;white-space:nowrap}
span {color:#697971;font-size:12px}
.submit {background:var(--forest);color:white;padding:0 13px}
@media(max-width:359px){
  .range-bar {gap:4px;font-size:12px}
  .submit {padding:0 9px}
}
</style>
