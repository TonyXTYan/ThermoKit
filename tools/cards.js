// The moving pictures of the labs on the front page. A clip is fetched and plays only while it is on the screen, over a still of its
// first picture, which stays where a browser won't play it. Someone who asked for less motion, of their system or in the menu of the page, gets the stills. The button
// under the name of the kit is for everyone else, or to change that.
{
  const button = document.querySelector('.top > .motion'), clips = [...document.querySelectorAll('.labs video')], seen = new Set();
  const less = () => document.documentElement.dataset.motion === 'less'; // as the device says, or as the visitor chose in the menu
  let moving = !less();
  const follow = clip => { if (moving && seen.has(clip)) clip.play().catch(() => {}); else clip.pause(); };
  const show = () => { button.textContent = moving ? 'Pause the pictures' : 'Play the pictures'; };
  const watch = new IntersectionObserver(all => {
    for (const { target, isIntersecting } of all) {
      seen[isIntersecting ? 'add' : 'delete'](target);
      follow(target);
    }
  }, { rootMargin: '80px' });
  for (const clip of clips) {
    clip.addEventListener('playing', () => clip.classList.add('on'), { once: true });
    watch.observe(clip);
  }
  const turn = on => { moving = on; clips.forEach(follow); show(); };
  button.addEventListener('click', () => turn(!moving));
  addEventListener('physics-kits-motion', () => { if (less()) turn(false); });
  show();
  button.hidden = !clips.length;
}
