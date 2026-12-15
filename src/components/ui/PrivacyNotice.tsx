import { REPO_URL } from "./GitHubStar";

/**
 * The one thing that separates this from every other passport photo site is that the photo
 * is never uploaded — and users kept missing it. The claim was already in the top bar and
 * the footer, but in both places it reads as a tagline and gets skimmed.
 *
 * Two changes fix that: say it where the hesitation actually happens (next to the file
 * picker, at the moment of handing over a photo of your face), and make it checkable rather
 * than asserted. "Turn your Wi-Fi off and it still works" is something a sceptic can try,
 * which is worth more than any badge — so it has to be exactly true. The models download when
 * the first photo is chosen, not with the page, which is why the test starts after that.
 */
export default function PrivacyNotice() {
  return (
    <section className="privacy" aria-labelledby="privacy-title">
      <span className="privacyMark" aria-hidden="true">🔒</span>

      <div className="privacyBody">
        <h2 className="privacyTitle" id="privacy-title">
          Your photo never leaves this device
        </h2>
        <p className="privacyText">
          It is never uploaded. The cropping, the face detection and the background removal
          all run as code inside this browser tab. Nothing is stored either — close the tab
          and the photo is gone.
        </p>

        <details className="privacyProof">
          <summary>Don't take our word for it — check</summary>
          <ul>
            <li>
              <strong>Turn off your Wi-Fi</strong> once your first photo's background has been
              replaced. By then the tools have downloaded, and you can carry on: change it,
              download it, even start another photo.
            </li>
            <li>
              <strong>Open your browser's Network tab</strong> (F12 → Network) and make a
              photo. You'll see the app's files and its face and background models download,
              some of them from Google and jsDelivr — and no request carrying your image.
            </li>
            <li>
              <strong>Read the code.</strong> It's{" "}
              <a href={REPO_URL} target="_blank" rel="noreferrer">public on GitHub</a>. The
              only server code handles the feedback form and the “It worked for me” count,
              and neither takes a photo.
            </li>
          </ul>
        </details>
      </div>
    </section>
  );
}
