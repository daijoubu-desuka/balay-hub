<script setup lang="ts">
interface LegalSection {
  heading: string
  paragraphs: string[]
  bullets?: string[]
}

defineProps<{
  title: string
  lastUpdated: string
  lastUpdatedDate: string
  introduction: string
  sections: LegalSection[]
}>()
</script>

<template>
  <div class="legal-page">
    <div class="wrap">
      <nav class="legal-breadcrumb" aria-label="Breadcrumb">
        <NuxtLink to="/">Home</NuxtLink>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{{ title }}</span>
      </nav>
      <article class="legal-document">
        <p class="legal-eyebrow">BahayHub · Butuan City</p>
        <h1>{{ title }}</h1>
        <p class="legal-updated">Last updated <time :datetime="lastUpdatedDate">{{ lastUpdated }}</time></p>
        <p class="legal-intro">{{ introduction }}</p>
        <section v-for="section in sections" :key="section.heading">
          <h2>{{ section.heading }}</h2>
          <p v-for="paragraph in section.paragraphs" :key="paragraph">{{ paragraph }}</p>
          <ul v-if="section.bullets?.length">
            <li v-for="bullet in section.bullets" :key="bullet">{{ bullet }}</li>
          </ul>
        </section>
        <NuxtLink to="/" class="legal-back">Back to BahayHub</NuxtLink>
      </article>
    </div>
  </div>
</template>
