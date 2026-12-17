# Road to 1,000

A countdown to Cristiano Ronaldo's 1,000th career goal. Plain HTML, no server and no keys. GitHub hosts it and checks for new goals.

## Put it online

1. Create a **public** repository on GitHub, with `main` as its branch.
2. Open **Settings > Pages** and set **Source** to **GitHub Actions**.
3. From this folder, run (with your own user and repository name):

   ```
   git init -b main
   git add .
   git commit -m "Road to 1,000"
   git remote add origin https://github.com/YOUR-USER/YOUR-REPO.git
   git push -u origin main
   ```

4. Open the **Actions** tab. When the run turns green, the site is at `https://YOUR-USER.github.io/YOUR-REPO/`.

If the first run failed because Pages was not switched on yet, do step 2 and press **Re-run all jobs**.

To use your own domain, add it under **Settings > Pages > Custom domain**.

## How goals get added

`scripts/update.mjs` runs twice an hour from 12:17 to 23:47 UTC. It adds a goal once a match has finished and every scorer is listed. GitHub can start scheduled runs late.

### Add one by hand

For a match the feed misses (check Super Cup games in particular): **Actions > Update goals and deploy > Run workflow**, fill in the opponent, competition, date and number of goals, then run it. If the feed lists that match later, those goals are not added twice, as long as the date is the same (UTC).

### Fix a mistake

Edit `public/data.json` on GitHub. Goals are put in date order and renumbered for you on the next check. You can add a match to `fixtures` there too; give it `"manual": true` so the updater keeps it.

## Good to know

- The data comes from the feed behind ESPN's website. It needs no key, but it is undocumented and can change or stop without notice. Check ESPN's terms before you put ads on the site or earn money from it.
- Only Al Nassr matches are checked. If he changes club, change `TEAM` in `scripts/update.mjs`.
- GitHub pauses scheduled runs in a public repository after 60 days without activity. Press **Enable workflow** in the Actions tab to restart them.
- This is an unofficial fan page. Keep that line in the footer, and get advice before selling anything with his name or image.

## Try it on your computer

`npx serve public`, then open the address it prints. Opening the file directly will not load the goals.
