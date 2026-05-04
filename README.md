\# AuthSDK



A lightweight authentication popup for web and mobile apps.

Supports \*\*Telegram\*\*, \*\*Google\*\*, and \*\*X (Twitter)\*\* login.

Built on \[Supabase](https://supabase.com).



\---



\## Features

\- Sign in and Sign up as separate flows

\- "No account found" prompt when a user tries to sign in without an account

\- Brand logo slot at the top of the popup

\- Dark, modern UI — drop it into any app

\- One file, no build tools needed



\---



\## Quick start



1\. Copy `auth-sdk.js` into your project

2\. Add this to your HTML:



\\`\\`\\`html

<script src="auth-sdk.js"></script>

<script>

&#x20; const auth = new AuthSDK({

&#x20;   supabaseUrl: 'https://YOUR\_PROJECT.supabase.co',

&#x20;   supabaseKey: 'YOUR\_ANON\_KEY',

&#x20;   appId: 'my-app',

&#x20;   logoUrl: 'https://yourdomain.com/logo.png', // optional

&#x20;   logoAlt: 'My App',

&#x20; });



&#x20; // Open sign in

&#x20; document.getElementById('loginBtn').onclick = () => auth.openSignIn();



&#x20; // Open sign up

&#x20; document.getElementById('signupBtn').onclick = () => auth.openSignUp();



&#x20; // React to login/logout

&#x20; auth.onAuthChange((user, event) => {

&#x20;   if (user) console.log('Logged in:', user.email);

&#x20;   else console.log('Logged out');

&#x20; });

</script>

\\`\\`\\`



\---



\## Config options



| Option | Type | Required | Description |

|---|---|---|---|

| `supabaseUrl` | string | Yes | Your Supabase project URL |

| `supabaseKey` | string | Yes | Your Supabase anon/public key |

| `appId` | string | Yes | Unique ID per app you build |

| `logoUrl` | string | No | URL to your brand logo (PNG/SVG) |

| `logoAlt` | string | No | Alt text for the logo |



\---



\## API reference



\\`\\`\\`javascript

auth.openSignIn()           // Open the sign-in popup

auth.openSignUp()           // Open the sign-up popup

auth.onAuthChange(fn)       // fn(user, event) called on login/logout

await auth.getUser()        // Returns current user or null

await auth.signOut()        // Signs user out

await auth.getProfile()     // Returns profile row from database

await auth.updateCustomData({ key: value }) // Save per-app data

\\`\\`\\`



\---



\## Using across multiple apps



Change `appId` per app — same Supabase backend, separate data:



\\`\\`\\`javascript

// App 1

const auth = new AuthSDK({ ...config, appId: 'travel-app' });



// App 2

const auth = new AuthSDK({ ...config, appId: 'finance-app' });

\\`\\`\\`



\---



\## Logo integration



Pass `logoUrl` to show your brand at the top of the popup:



\\`\\`\\`javascript

const auth = new AuthSDK({

&#x20; ...config,

&#x20; logoUrl: 'https://yourdomain.com/logo.png',

&#x20; logoAlt: 'My App',

});

\\`\\`\\`



Recommended: PNG or SVG, transparent background, legible on dark backgrounds.



\---



\## Supabase setup



Run `supabase-setup.sql` once in your Supabase SQL editor.

Then enable Google, X, and Telegram under \*\*Authentication → Providers\*\*.



\---



\## License

MIT — free to use in personal and commercial projects.

