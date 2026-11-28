<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { t } from './i18n.svelte'

  /** The pancake, the app's name and a message, for pages with nothing to show yet. */
  let { message }: { message: string } = $props()
</script>

<!-- the class name is also what hides the background watermark (see app.css) -->
<div class="empty">
  <img src="/pancake.svg" alt="" width="160" height="160" />
  <strong class="appname">{t('appName')}</strong>
  <p>{message}</p>
</div>

<style>
  .appname {
    font-size: 1.4rem;
    font-weight: 800;
    letter-spacing: 0.02em;
    color: var(--accent);
    line-height: 1.1;
  }
  p {
    margin: 0;
  }
</style>
