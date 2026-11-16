

## Faculty photo mapping update (16 Nov 2026)

Faculty image URLs were matched to the official CMR CSM faculty directory where the faculty name/JNTU ID could be matched. Dr. G. Sharada's image is taken from the official CSM HOD page. Images for faculty not verifiable on those pages are left with their existing source/fallback initials rather than assigning another person's photo.

Official references:
- https://cmrcet.ac.in/csm-faculty/
- https://cmrcet.ac.in/csm-hod/

The image renderer no longer sends an explicit `no-referrer` policy, which can prevent some external image hosts from serving images. Failed image requests still fall back to initials.

## Netlify deployment

This is a static site. Set the Netlify publish directory to the project root (`.`), and leave the build command empty. Push changes to the connected GitHub branch to trigger automatic deployment.
