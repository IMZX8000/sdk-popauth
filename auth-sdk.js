/**
 * PopAuth SDK — auth-sdk.js
 * Version: 1.0.0
 * Repo: https://github.com/IMZX8000/sdk-popauth
 * License: MIT
 *
 * A lightweight authentication popup SDK.
 * Supports Telegram, Google, and X (Twitter) login via Supabase.
 *
 * Usage:
 *   <script src="auth-sdk.js"></script>
 *   <script>
 *     const auth = new AuthSDK({
 *       supabaseUrl: 'https://YOUR_PROJECT.supabase.co',
 *       supabaseKey: 'YOUR_ANON_KEY',
 *       appId: 'my-app',
 *       logoUrl: 'https://yourdomain.com/logo.png', // optional
 *     });
 *     auth.openSignIn();   // open sign-in popup
 *     auth.openSignUp();   // open sign-up popup
 *   </script>
 */

// ─────────────────────────────────────────────────────────────────────────
// LOGO INTEGRATION — for developers / AI integrating this SDK
// ─────────────────────────────────────────────────────────────────────────
// Pass a `logoUrl` when creating the SDK to display your brand logo
// at the top of the popup.
//
//   const auth = new AuthSDK({
//     supabaseUrl: 'https://xxx.supabase.co',
//     supabaseKey: 'your-anon-key',
//     appId:       'my-app',
//     logoUrl:     'https://yourdomain.com/logo.png',  // <-- your logo
//     logoAlt:     'My App Name',
//   });
//
// Logo specs:
//   - PNG or SVG with transparent background
//   - Displayed at max 120px wide x 44px tall
//   - Should be legible on dark backgrounds
//   - Omit logoUrl to show the dashed placeholder instead
// ─────────────────────────────────────────────────────────────────────────

class AuthSDK {
  constructor(config = {}) {
    this._url     = config.supabaseUrl || '';
    this._key     = config.supabaseKey || '';
    this._appId   = config.appId       || 'default';
    this._logoUrl = config.logoUrl     || null;
    this._logoAlt = config.logoAlt     || 'App logo';
    this._client  = null;
    this._listeners = [];
    this._popup   = null;
    // which view is showing: 'signin' | 'signup' | 'no-account'
    this._view    = 'signin';
    this._init();
  }

  // ── Bootstrap ─────────────────────────────────────────────────────────

  async _init() {
    this._injectStyles();
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this._buildPopup());
    } else {
      this._buildPopup();
    }
    if (this._url && this._key && !this._url.includes('YOUR_PROJECT')) {
      await this._loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js');
      this._client = window.supabase.createClient(this._url, this._key);
      this._client.auth.onAuthStateChange(async (event, session) => {
        const user = session?.user ?? null;
        if (user) await this._ensureProfile(user);
        this._listeners.forEach(fn => fn(user, event));
        if (user) this._closePopup();
      });
    }
  }

  _loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) return resolve();
      const s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  // ── Build popup ────────────────────────────────────────────────────────

  _buildPopup() {
    const overlay = document.createElement('div');
    overlay.id = 'authsdk-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Authentication');
    overlay.innerHTML = `<div class="authsdk-popup" id="authsdk-popup">
      <button class="authsdk-close" id="authsdk-close" aria-label="Close">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
        </svg>
      </button>
      <div class="authsdk-logo-zone">${this._logoHTML()}</div>

      <!-- ── SIGN IN VIEW ── -->
      <div class="authsdk-view" id="view-signin">
        <div class="authsdk-header">
          <div class="authsdk-mode-pill authsdk-mode-signin">Sign in</div>
          <h2 class="authsdk-title">Welcome</h2>
          <p class="authsdk-sub">Sign in to your existing account</p>
        </div>
        <div class="authsdk-btns">
          ${this._providerBtns('signin')}
        </div>
        <div class="authsdk-switch-row">
          <span class="authsdk-switch-text">Don't have an account?</span>
          <button class="authsdk-switch-btn" id="authsdk-goto-signup">Sign up</button>
        </div>
        <p class="authsdk-footer">By continuing you agree to our Terms &amp; Privacy Policy</p>
      </div>

      <!-- ── SIGN UP VIEW ── -->
      <div class="authsdk-view" id="view-signup" style="display:none">
        <div class="authsdk-header">
          <div class="authsdk-mode-pill authsdk-mode-signup">Sign up</div>
          <h2 class="authsdk-title">Create account</h2>
          <p class="authsdk-sub">Choose how you'd like to join</p>
        </div>
        <div class="authsdk-btns">
          ${this._providerBtns('signup')}
        </div>
        <div class="authsdk-switch-row">
          <span class="authsdk-switch-text">Already have an account?</span>
          <button class="authsdk-switch-btn" id="authsdk-goto-signin">Sign in</button>
        </div>
        <p class="authsdk-footer">By continuing you agree to our Terms &amp; Privacy Policy</p>
      </div>

      <!-- ── NO ACCOUNT VIEW ── -->
      <div class="authsdk-view" id="view-no-account" style="display:none">
        <div class="authsdk-noaaccount-icon">?</div>
        <div class="authsdk-header">
          <h2 class="authsdk-title">No account found</h2>
          <p class="authsdk-sub">We couldn't find an account linked to that profile. Would you like to create one?</p>
        </div>
        <div class="authsdk-noac-btns">
          <button class="authsdk-noac-signup" id="authsdk-noac-signup">Yes, create account</button>
          <button class="authsdk-noac-cancel" id="authsdk-noac-cancel">Cancel</button>
        </div>
      </div>
    </div>`;

    document.body.appendChild(overlay);
    this._popup = overlay;

    // Close
    overlay.addEventListener('click', e => { if (e.target === overlay) this._closePopup(); });
    overlay.querySelector('#authsdk-close').addEventListener('click', () => this._closePopup());
    document.addEventListener('keydown', e => { if (e.key === 'Escape') this._closePopup(); });

    // View switches
    overlay.querySelector('#authsdk-goto-signup').addEventListener('click', () => this._showView('signup'));
    overlay.querySelector('#authsdk-goto-signin').addEventListener('click', () => this._showView('signin'));

    // No-account actions
    overlay.querySelector('#authsdk-noac-signup').addEventListener('click', () => this._showView('signup'));
    overlay.querySelector('#authsdk-noac-cancel').addEventListener('click', () => this._closePopup());

    // Provider buttons — sign in
    overlay.querySelector('#btn-signin-tg').addEventListener('click',     () => this._handleAuth('telegram', 'signin'));
    overlay.querySelector('#btn-signin-google').addEventListener('click', () => this._handleAuth('google',   'signin'));
    overlay.querySelector('#btn-signin-x').addEventListener('click',      () => this._handleAuth('twitter',  'signin'));

    // Provider buttons — sign up
    overlay.querySelector('#btn-signup-tg').addEventListener('click',     () => this._handleAuth('telegram', 'signup'));
    overlay.querySelector('#btn-signup-google').addEventListener('click', () => this._handleAuth('google',   'signup'));
    overlay.querySelector('#btn-signup-x').addEventListener('click',      () => this._handleAuth('twitter',  'signup'));
  }

  _logoHTML() {
    if (this._logoUrl) {
      return `<img src="${this._logoUrl}" alt="${this._logoAlt}" class="authsdk-logo-img">`;
    }
    return `<div class="authsdk-logo-placeholder" title="Set logoUrl in AuthSDK config to show your brand logo">
      <div class="authsdk-logo-ring"></div>
      <span class="authsdk-logo-hint">YOUR LOGO</span>
    </div>`;
  }

  _providerBtns(mode) {
    const tgIcon = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8l-1.68 7.92c-.12.56-.46.7-.92.44l-2.56-1.88-1.24 1.2c-.14.14-.26.26-.52.26l.18-2.62 4.72-4.28c.2-.18-.04-.28-.32-.1L7.86 14.46l-2.52-.78c-.54-.18-.56-.54.12-.8l9.84-3.8c.46-.16.86.1.34.72z" fill="white"/></svg>`;
    const googleIcon = `<svg width="18" height="18" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>`;
    const xIcon = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.748l7.73-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`;

    return `
      <button class="authsdk-btn authsdk-btn-tg" id="btn-${mode}-tg">
        <span class="authsdk-btn-icon">${tgIcon}</span>
        <span class="authsdk-btn-label">Continue with Telegram</span>
        <span class="authsdk-btn-arrow">›</span>
      </button>
      <button class="authsdk-btn authsdk-btn-google" id="btn-${mode}-google">
        <span class="authsdk-btn-icon">${googleIcon}</span>
        <span class="authsdk-btn-label">Continue with Google</span>
        <span class="authsdk-btn-arrow">›</span>
      </button>
      <button class="authsdk-btn authsdk-btn-x" id="btn-${mode}-x">
        <span class="authsdk-btn-icon">${xIcon}</span>
        <span class="authsdk-btn-label">Continue with X</span>
        <span class="authsdk-btn-arrow">›</span>
      </button>`;
  }

  // ── View management ────────────────────────────────────────────────────

  _showView(viewId) {
    this._view = viewId;
    ['signin','signup','no-account'].forEach(v => {
      const el = this._popup?.querySelector(`#view-${v}`);
      if (el) el.style.display = v === viewId ? '' : 'none';
    });
    // Swap popup accent color per mode
    const popup = this._popup?.querySelector('#authsdk-popup');
    if (popup) {
      popup.classList.remove('authsdk-mode-is-signin','authsdk-mode-is-signup','authsdk-mode-is-noac');
      const cls = viewId === 'signin' ? 'authsdk-mode-is-signin'
                : viewId === 'signup' ? 'authsdk-mode-is-signup'
                : 'authsdk-mode-is-noac';
      popup.classList.add(cls);
    }
  }

  // ── Auth handling ──────────────────────────────────────────────────────

  async _handleAuth(provider, mode) {
    const btnId = `#btn-${mode}-${provider === 'telegram' ? 'tg' : provider === 'twitter' ? 'x' : 'google'}`;
    const btn = this._popup?.querySelector(btnId);
    btn?.classList.add('loading');

    // Demo mode — simulate the two different paths
    if (!this._client) {
      setTimeout(() => {
        btn?.classList.remove('loading');
        if (mode === 'signin') {
          // Simulate: randomly show "no account" 40% of the time so you can see the flow
          const hasAccount = Math.random() > 0.4;
          if (hasAccount) {
            const fakeUser = { id:'demo-user', email:'demo@example.com', provider, user_metadata:{ full_name:'Demo User' } };
            this._listeners.forEach(fn => fn(fakeUser, 'SIGNED_IN'));
            this._closePopup();
          } else {
            this._showView('no-account');
          }
        } else {
          // Sign up — always succeeds in demo
          const fakeUser = { id:'demo-new', email:'newuser@example.com', provider, user_metadata:{ full_name:'New User' } };
          this._listeners.forEach(fn => fn(fakeUser, 'SIGNED_UP'));
          this._closePopup();
        }
      }, 1000);
      return;
    }

    // Real Supabase flow
    try {
      const p = provider === 'twitter' ? 'twitter' : provider;
      const { error } = await this._client.auth.signInWithOAuth({
        provider: p,
        options: { redirectTo: window.location.href }
      });
      if (error) throw error;
    } catch(e) {
      btn?.classList.remove('loading');
      // If sign-in attempt but no account exists, Supabase returns a specific error
      if (mode === 'signin' && e.message?.toLowerCase().includes('no user')) {
        this._showView('no-account');
      }
    }
  }

  // ── Public API ─────────────────────────────────────────────────────────

  /** Open popup in sign-in mode (default) */
  openSignIn() {
    this._showView('signin');
    this._popup?.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  /** Open popup directly in sign-up mode */
  openSignUp() {
    this._showView('signup');
    this._popup?.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  _closePopup() {
    this._popup?.classList.remove('open');
    document.body.style.overflow = '';
  }

  onAuthChange(callback) {
    this._listeners.push(callback);
    return () => { this._listeners = this._listeners.filter(fn => fn !== callback); };
  }

  async getUser() {
    if (!this._client) return null;
    const { data } = await this._client.auth.getUser();
    return data?.user ?? null;
  }

  async signOut() {
    if (!this._client) return;
    await this._client.auth.signOut();
    this._listeners.forEach(fn => fn(null, 'SIGNED_OUT'));
  }

  async getProfile() {
    if (!this._client) return null;
    const user = await this.getUser();
    if (!user) return null;
    const { data } = await this._client.from('user_profiles').select('*')
      .eq('user_id', user.id).eq('app_id', this._appId).single();
    return data;
  }

  async updateCustomData(newData) {
    const profile = await this.getProfile();
    if (!profile) throw new Error('Not logged in');
    const merged = { ...(profile.custom || {}), ...newData };
    await this._client.from('user_profiles').update({ custom: merged }).eq('id', profile.id);
    return merged;
  }

  async _ensureProfile(user) {
    const { data } = await this._client.from('user_profiles').select('id')
      .eq('user_id', user.id).eq('app_id', this._appId).single();
    if (!data) {
      await this._client.from('user_profiles').insert({
        user_id: user.id, app_id: this._appId,
        email: user.email,
        name: user.user_metadata?.full_name || '',
        avatar_url: user.user_metadata?.avatar_url || '',
        custom: {}, created_at: new Date().toISOString(),
      });
    }
  }

  // ── Styles ─────────────────────────────────────────────────────────────

  _injectStyles() {
    if (document.getElementById('authsdk-styles')) return;
    const s = document.createElement('style');
    s.id = 'authsdk-styles';
    s.textContent = `
@import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600&display=swap');

#authsdk-overlay{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(6,6,14,.78);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);opacity:0;pointer-events:none;transition:opacity .22s ease;font-family:'Sora',sans-serif}
#authsdk-overlay.open{opacity:1;pointer-events:all}

.authsdk-popup{position:relative;width:92%;max-width:390px;padding:32px 28px 24px;border-radius:22px;background:linear-gradient(155deg,#1e1e2e 0%,#141420 55%,#0f0f1a 100%);border:1px solid rgba(255,255,255,.08);box-shadow:0 0 0 1px rgba(255,255,255,.05) inset,0 40px 100px rgba(0,0,0,.8),0 0 80px rgba(120,80,255,.07);transform:translateY(22px) scale(.96);transition:transform .32s cubic-bezier(.34,1.44,.64,1),box-shadow .4s ease;overflow:hidden}
.authsdk-popup::before{content:'';position:absolute;top:0;left:8%;right:8%;height:1px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.28),transparent);transition:background .4s}
.authsdk-popup::after{content:'';position:absolute;top:-80px;left:50%;transform:translateX(-50%);width:300px;height:180px;background:radial-gradient(ellipse,rgba(120,80,255,.15) 0%,transparent 70%);pointer-events:none;z-index:0;transition:background .4s}
#authsdk-overlay.open .authsdk-popup{transform:translateY(0) scale(1)}

/* Sign-up accent — green glow */
.authsdk-popup.authsdk-mode-is-signup::after{background:radial-gradient(ellipse,rgba(14,122,90,.2) 0%,transparent 70%)}
.authsdk-popup.authsdk-mode-is-signup{box-shadow:0 0 0 1px rgba(255,255,255,.05) inset,0 40px 100px rgba(0,0,0,.8),0 0 80px rgba(14,122,90,.1)}

/* No-account accent — amber */
.authsdk-popup.authsdk-mode-is-noac::after{background:radial-gradient(ellipse,rgba(200,130,20,.18) 0%,transparent 70%)}
.authsdk-popup.authsdk-mode-is-noac{box-shadow:0 0 0 1px rgba(255,255,255,.05) inset,0 40px 100px rgba(0,0,0,.8),0 0 80px rgba(200,130,20,.08)}

.authsdk-close{position:absolute;top:14px;right:14px;z-index:3;width:26px;height:26px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);border-radius:8px;color:rgba(255,255,255,.4);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background .15s,color .15s}
.authsdk-close:hover{background:rgba(255,255,255,.12);color:#fff}

.authsdk-logo-zone{position:relative;z-index:1;display:flex;align-items:center;justify-content:center;margin-bottom:18px;min-height:50px}
.authsdk-logo-img{max-width:120px;max-height:44px;object-fit:contain;filter:brightness(1.1) drop-shadow(0 2px 8px rgba(0,0,0,.4))}
.authsdk-logo-placeholder{display:flex;flex-direction:column;align-items:center;gap:5px}
.authsdk-logo-ring{width:46px;height:46px;border-radius:14px;border:1.5px dashed rgba(255,255,255,.18);background:rgba(255,255,255,.03);box-shadow:0 0 0 6px rgba(120,80,255,.04) inset;transition:border-color .2s}
.authsdk-logo-ring:hover{border-color:rgba(255,255,255,.3)}
.authsdk-logo-hint{font-size:9px;letter-spacing:2.5px;text-transform:uppercase;color:rgba(255,255,255,.18);font-weight:500}

/* Mode pill */
.authsdk-mode-pill{display:inline-block;font-size:10px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;padding:3px 10px;border-radius:20px;margin-bottom:10px}
.authsdk-mode-signin{background:rgba(120,80,255,.18);color:rgba(190,165,255,.9);border:1px solid rgba(120,80,255,.3)}
.authsdk-mode-signup{background:rgba(14,122,90,.18);color:rgba(100,220,170,.9);border:1px solid rgba(14,122,90,.35)}

.authsdk-header{position:relative;z-index:1;text-align:center;margin-bottom:20px}
.authsdk-title{font-size:21px;font-weight:600;color:#fff;letter-spacing:-.35px;margin-bottom:5px}
.authsdk-sub{font-size:13px;font-weight:300;color:rgba(255,255,255,.4);line-height:1.5}

.authsdk-btns{position:relative;z-index:1;display:flex;flex-direction:column;gap:9px}
.authsdk-btn{display:flex;align-items:center;gap:11px;width:100%;padding:12px 15px;border-radius:13px;border:1px solid transparent;font-family:'Sora',sans-serif;font-size:13.5px;font-weight:500;cursor:pointer;text-align:left;position:relative;overflow:hidden;transition:transform .14s,box-shadow .14s}
.authsdk-btn::before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.09) 0%,transparent 100%);opacity:0;transition:opacity .18s}
.authsdk-btn:hover::before{opacity:1}
.authsdk-btn:hover{transform:translateY(-2px)}
.authsdk-btn:active{transform:translateY(0)}
.authsdk-btn.loading{pointer-events:none;opacity:.6}
.authsdk-btn-tg{background:linear-gradient(135deg,#2098d8 0%,#167aae 100%);color:#fff;border-color:rgba(255,255,255,.14);box-shadow:0 4px 18px rgba(32,152,216,.28),0 1px 0 rgba(255,255,255,.14) inset}
.authsdk-btn-tg:hover{box-shadow:0 8px 28px rgba(32,152,216,.42),0 1px 0 rgba(255,255,255,.14) inset}
.authsdk-btn-google{background:linear-gradient(135deg,#28283c 0%,#1e1e2e 100%);color:#ddddf0;border-color:rgba(255,255,255,.1);box-shadow:0 4px 14px rgba(0,0,0,.35),0 1px 0 rgba(255,255,255,.07) inset}
.authsdk-btn-google:hover{box-shadow:0 8px 22px rgba(0,0,0,.5),0 1px 0 rgba(255,255,255,.1) inset}
.authsdk-btn-x{background:linear-gradient(135deg,#18182a 0%,#0e0e1c 100%);color:#ddddf0;border-color:rgba(255,255,255,.07);box-shadow:0 4px 14px rgba(0,0,0,.35),0 1px 0 rgba(255,255,255,.04) inset}
.authsdk-btn-x:hover{box-shadow:0 8px 22px rgba(0,0,0,.55),0 1px 0 rgba(255,255,255,.07) inset}
.authsdk-btn-icon{width:22px;height:22px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.authsdk-btn-label{flex:1}
.authsdk-btn-arrow{font-size:17px;opacity:.35;transition:opacity .14s,transform .14s}
.authsdk-btn:hover .authsdk-btn-arrow{opacity:.7;transform:translateX(4px)}

/* Switch row */
.authsdk-switch-row{position:relative;z-index:1;display:flex;align-items:center;justify-content:center;gap:6px;margin-top:18px}
.authsdk-switch-text{font-size:12px;font-weight:300;color:rgba(255,255,255,.35)}
.authsdk-switch-btn{background:none;border:none;font-family:'Sora',sans-serif;font-size:12px;font-weight:500;cursor:pointer;padding:0;text-decoration:underline;text-underline-offset:2px;transition:color .15s}
#view-signin .authsdk-switch-btn{color:rgba(100,220,170,.8)}
#view-signin .authsdk-switch-btn:hover{color:rgba(100,220,170,1)}
#view-signup .authsdk-switch-btn{color:rgba(190,165,255,.8)}
#view-signup .authsdk-switch-btn:hover{color:rgba(190,165,255,1)}

/* No-account view */
.authsdk-noaaccount-icon{position:relative;z-index:1;width:52px;height:52px;border-radius:16px;background:rgba(200,130,20,.15);border:1px solid rgba(200,130,20,.3);display:flex;align-items:center;justify-content:center;font-size:22px;margin:0 auto 18px;color:rgba(240,180,60,.9)}
.authsdk-noac-btns{position:relative;z-index:1;display:flex;flex-direction:column;gap:10px;margin-top:6px}
.authsdk-noac-signup{padding:13px;border-radius:13px;background:linear-gradient(135deg,#0e7a5a,#0a6648);border:1px solid rgba(255,255,255,.1);color:#fff;font-family:'Sora',sans-serif;font-size:14px;font-weight:500;cursor:pointer;box-shadow:0 4px 18px rgba(14,122,90,.3),0 1px 0 rgba(255,255,255,.1) inset;transition:transform .14s,box-shadow .14s}
.authsdk-noac-signup:hover{transform:translateY(-2px);box-shadow:0 8px 24px rgba(14,122,90,.45),0 1px 0 rgba(255,255,255,.1) inset}
.authsdk-noac-cancel{padding:11px;border-radius:13px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09);color:rgba(255,255,255,.45);font-family:'Sora',sans-serif;font-size:14px;font-weight:400;cursor:pointer;transition:background .15s,color .15s}
.authsdk-noac-cancel:hover{background:rgba(255,255,255,.09);color:rgba(255,255,255,.7)}

.authsdk-footer{position:relative;z-index:1;font-size:10.5px;font-weight:300;color:rgba(255,255,255,.16);text-align:center;margin-top:16px;line-height:1.6}
.authsdk-view{position:relative;z-index:1}
`;
    document.head.appendChild(s);
  }
}

// Export for Node/bundler environments
if (typeof module !== "undefined") module.exports = { AuthSDK };
else window.AuthSDK = AuthSDK;
