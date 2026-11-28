<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { t } from './i18n.svelte'
  import { bpToText, parseBp, setShareStep, WEB_UNIT_BP, WEB_UNITS, type SplitDraft } from './split'
  import { store } from './store.svelte'

  /**
   * A spider web with one corner per person. A corner's distance from the center is that person's
   * share, drawn on a square-root scale so the *area* of the shape matches the share and small
   * shares stay grabbable. Dragging snaps to 5% steps and the other corners rebalance so the total
   * stays at 100%. Everything is written back to `draft.percentText`.
   */
  let { ids, draft = $bindable() }: { ids: string[]; draft: SplitDraft } = $props()

  const R = 95 // web radius in svg units
  const MIN_HANDLE = 0.2 // keep a corner grabbable at 0%
  const RINGS = [0.1, 0.25, 0.5, 0.75, 1]
  const TICKS = Array.from({ length: WEB_UNITS }, (_, k) => (k + 1) / WEB_UNITS)

  let svg = $state<SVGSVGElement>()
  let active = $state<string | null>(null)

  const n = $derived(ids.length)
  const bpOf = (id: string) => parseBp(draft.percentText[id] ?? '') ?? 0
  /** Share (0..1) to distance from the center (0..1). */
  const dist = (share: number) => Math.sqrt(Math.max(0, Math.min(1, share)))

  const angle = (i: number) => -Math.PI / 2 + (2 * Math.PI * i) / n
  const dir = (i: number) => ({ x: Math.cos(angle(i)), y: Math.sin(angle(i)) })
  const point = (i: number, f: number) => ({ x: dir(i).x * R * f, y: dir(i).y * R * f })
  const poly = (f: (id: string) => number) =>
    ids.map((id, i) => point(i, f(id))).map((p) => `${p.x},${p.y}`).join(' ')

  const shapePoints = $derived(poly((id) => dist(bpOf(id) / 10000)))
  const label = (name: string) => (name.length > 11 ? name.slice(0, 10) + '…' : name)
  const anchor = (i: number) => {
    const x = dir(i).x
    return x > 0.3 ? 'start' : x < -0.3 ? 'end' : 'middle'
  }
  const pct = (id: string) => draft.percentText[id] || '0'

  function apply(id: string, units: number) {
    const current: Record<string, number> = {}
    for (const x of ids) current[x] = bpOf(x)
    const next = setShareStep(current, ids, id, units)
    for (const x of ids) draft.percentText[x] = bpToText(next[x] ?? 0)
  }

  function toSvg(e: PointerEvent) {
    const m = svg?.getScreenCTM()
    if (!svg || !m) return { x: 0, y: 0 }
    const pt = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    return pt.matrixTransform(m.inverse())
  }

  function down(e: PointerEvent, id: string) {
    active = id
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    e.preventDefault()
  }

  function move(e: PointerEvent, id: string, i: number) {
    if (active !== id) return
    const p = toSvg(e)
    const u = dir(i)
    const f = Math.max(0, Math.min(1, (p.x * u.x + p.y * u.y) / R))
    const units = Math.round(f * f * WEB_UNITS)
    if (units * WEB_UNIT_BP !== bpOf(id)) apply(id, units)
  }

  function onkey(e: KeyboardEvent, id: string) {
    const units = Math.round(bpOf(id) / WEB_UNIT_BP)
    const step = e.shiftKey ? 2 : 1
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') apply(id, units + step)
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') apply(id, units - step)
    else return
    e.preventDefault()
  }
</script>

{#if n >= 2}
  <svg bind:this={svg} viewBox="-165 -140 330 285" class="web" role="group" aria-label={t('splitPercent')}>
    {#each RINGS as share (share)}
      <polygon points={poly(() => dist(share))} class="ring" />
    {/each}
    {#each ids as id, i (id)}
      <line x1="0" y1="0" x2={point(i, 1).x} y2={point(i, 1).y} class="axis" />
      {#each TICKS as share (share)}
        <circle cx={point(i, dist(share)).x} cy={point(i, dist(share)).y} r="1.1" class="tick" />
      {/each}
    {/each}

    <polygon points={shapePoints} class="shape" />

    {#each ids as id, i (id)}
      {@const hp = point(i, Math.max(dist(bpOf(id) / 10000), MIN_HANDLE))}
      {@const lp = point(i, 1.22)}
      <text x={lp.x} y={lp.y - 3} text-anchor={anchor(i)} class="name">{label(store.memberName(id))}</text>
      <text x={lp.x} y={lp.y + 11} text-anchor={anchor(i)} class="pct">{pct(id)} %</text>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <circle
        cx={hp.x}
        cy={hp.y}
        r="13"
        class="handle"
        class:active={active === id}
        role="slider"
        tabindex="0"
        aria-label={store.memberName(id)}
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow={bpOf(id) / 100}
        onpointerdown={(e) => down(e, id)}
        onpointermove={(e) => move(e, id, i)}
        onpointerup={() => (active = null)}
        onpointercancel={() => (active = null)}
        onkeydown={(e) => onkey(e, id)}
      />
    {/each}
  </svg>
  <p class="hint">{t('webHint')}</p>
{/if}

<style>
  .web {
    display: block;
    width: 100%;
    max-width: 22rem;
    margin: 0.5rem auto 0;
    user-select: none;
    -webkit-user-select: none;
  }
  .ring {
    fill: none;
    stroke: var(--text);
    stroke-opacity: 0.16;
    stroke-width: 1;
  }
  .axis {
    stroke: var(--text);
    stroke-opacity: 0.16;
    stroke-width: 1;
  }
  .tick {
    fill: var(--text);
    fill-opacity: 0.35;
  }
  .shape {
    fill: var(--primary);
    fill-opacity: 0.4;
    stroke: var(--accent);
    stroke-width: 2.5;
    stroke-linejoin: round;
  }
  .handle {
    fill: var(--primary);
    stroke: var(--text);
    stroke-width: 2.5;
    cursor: grab;
    touch-action: none;
    outline: none;
  }
  .handle:focus-visible,
  .handle.active {
    stroke: var(--highlight);
    stroke-width: 4;
  }
  .handle.active {
    cursor: grabbing;
  }
  .name {
    font-size: 12px;
    font-weight: 700;
    fill: var(--text);
  }
  .pct {
    font-size: 12px;
    fill: var(--accent);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
</style>
