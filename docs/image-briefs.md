# SAI Markets image briefs

> **Update:** the site is now light-only with no photos or illustrations on the pages. The hero dashboard, service card and showroom device images were removed. The briefs below are kept for reference only. Live image files are the logo, favicon, touch icon and OG banner.

Every image ships today as a crisp SVG placeholder in `site/assets/images/`. To swap one in, generate the image, export it at the listed size, and either keep the filename or update the `src` in the generator output.
Shared style for every prompt: *matte #1c1f24 charcoal surfaces, soft studio lighting, subtle rim light in #1394d8 blue, #1fa8a8 teal and #33c078 green, clean premium tech aesthetic, no text artifacts, no logos except SAI where stated.*

| File | Size | AI prompt (append shared style) | Alt text |
|---|---|---|---|
| hero-dashboard.webp | 1400x900 | Floating glassmorphism business dashboard: sales line chart, three KPI cards in rupees, side panel with a WhatsApp-style order chat, dark aurora background | Business dashboard with sales chart, metrics and a WhatsApp order chat |
| service-website.webp | 800x600 | Laptop showing a modern shop website on a matte desk, glowing rim light | Website Building illustration |
| service-app.webp | 800x600 | Two smartphones showing an ordering app and admin dashboard, floating at an angle | App Building illustration |
| service-inventory.webp | 800x600 | Neat stacked product boxes with barcode labels next to a tablet showing stock levels | Inventory Management illustration |
| service-staff.webp | 800x600 | Phone showing staff attendance and shift schedule, small team avatars in glass chips | Staff Management illustration |
| service-ai-ads.webp | 800x600 | Vertical reel frames of a product with play icon, sparkles suggesting AI generation | AI Ads & Reels illustration |
| service-whatsapp.webp | 800x600 | Phone with chat bubbles showing an automated menu and an order confirmation | WhatsApp Automation illustration |
| showroom-devices.webp | 1200x800 | Laptop and phone showing yourshop.sai.markets: bento grid of product photos, green "Order on WhatsApp" button | SAI Showroom storefront on laptop and phone with WhatsApp ordering |
| og-banner.jpg | 1200x630 | Wide banner, SAI Markets wordmark left, glass UI cards right, tagline "AI & Tech Studio" | SAI Markets AI and tech studio banner |
| favicon.svg / apple-touch-icon.png | 64 / 180 | Rounded square #23272e with gradient "S" mark (blue to teal to green) | (decorative) |

Keep explicit `width`/`height` attributes when swapping so CLS stays 0. Use `loading="lazy" decoding="async"` for everything below the fold. Keep the hero eager with `fetchpriority="high"`.
