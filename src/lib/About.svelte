<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { MAKER, VERSION, WEBSITE } from './about'
  import { t } from './i18n.svelte'
</script>

<div class="page">
  <section class="about">
    <img src="/pancake.svg" alt="" width="96" height="96" />
    <h2>{t('appName')}</h2>
    <p class="hint">{t('tagline')}</p>

    <dl>
      <dt>{t('aboutVersion')}</dt>
      <dd>{VERSION}</dd>
      <dt>{t('aboutMaker')}</dt>
      <dd>{MAKER}</dd>
      <dt>{t('aboutLicense')}</dt>
      <dd>GPL-3.0-or-later</dd>
      <dt>{t('aboutWebsite')}</dt>
      <dd>
        <!-- A plain link: the Android app hands it to the phone's browser. The app itself needs no internet. -->
        <a href={WEBSITE}>{WEBSITE.replace('https://', '')}</a>
      </dd>
    </dl>

    <p class="hint">{t('aboutPrivacy')}</p>
  </section>
</div>

<style>
  .about {
    text-align: center;
  }
  h2 {
    margin: 0.4rem 0 0.1rem;
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.4rem 1rem;
    margin: 1.2rem auto;
    max-width: 22rem;
    text-align: left;
  }
  dt {
    opacity: 0.7;
  }
  dd {
    margin: 0;
    font-weight: 600;
    text-align: right;
    overflow-wrap: anywhere;
  }
  a {
    color: var(--accent);
  }
</style>
