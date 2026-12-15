<template>
  <!-- FRONTEND SECTION GUIDE: Authentication layout: minimal wrapper for login/signup page content. -->
  <div>
    <AppHeader />
    <main id="main"><slot /></main>
    <footer class="footer" style="margin-top:0;padding:22px 0">
      <div class="wrap" style="display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap">
        <Logo :size="24" />
        <span style="color:var(--muted);font-size:13px">Butuan City real estate · BahayHub accounts</span>
        <nav style="display:flex;gap:16px;font-weight:700;color:var(--ink)"><NuxtLink to="/">Home</NuxtLink><NuxtLink to="/browse">Browse</NuxtLink><NuxtLink to="/for-rent">For Rent</NuxtLink></nav>
      </div>
    </footer>
  </div>
</template>
