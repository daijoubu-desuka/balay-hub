<template>
  <!-- FRONTEND SECTION GUIDE: Default layout: global header -> main page slot -> global footer. -->
  <div>
    <AppHeader />
    <main id="main"><slot /></main>
    <AppFooter />
  </div>
</template>
