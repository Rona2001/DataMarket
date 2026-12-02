import type { Metadata } from 'next'
import LegalShell, { LegalSection, Todo } from '@/components/layout/LegalShell'

export const metadata: Metadata = {
  title: 'Mentions légales | datrust',
  description: "Éditeur, directeur de publication, hébergeurs et propriété intellectuelle du site datrust, la place de marché de données vérifiées.",
}

export default function MentionsLegalesPage() {
  return (
    <LegalShell
      title="Mentions légales"
      intro="Informations légales relatives à l'éditeur du site datrust.fr, conformément à l'article 6 de la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l'économie numérique."
      updated="3 août 2026"
    >
      <LegalSection title="1. Éditeur du site">
        <p>Le site datrust.fr est édité par :</p>
        <ul className="space-y-1.5 pl-4">
          <li>Dénomination sociale : <Todo>à compléter : raison sociale</Todo></li>
          <li>Forme juridique : <Todo>à compléter : SAS, SASU, micro entreprise…</Todo></li>
          <li>Capital social : <Todo>à compléter</Todo></li>
          <li>Numéro SIREN / SIRET : <Todo>à compléter</Todo></li>
          <li>Immatriculation au RCS : <Todo>à compléter : ville et numéro</Todo></li>
          <li>Numéro de TVA intracommunautaire : <Todo>à compléter</Todo></li>
          <li>Siège social : <Todo>à compléter : adresse postale complète</Todo></li>
          <li>Adresse électronique : <a href="mailto:rona.nasro@datrust.fr" className="accent-text hover:underline">rona.nasro@datrust.fr</a></li>
          <li>Téléphone : <Todo>à compléter</Todo></li>
        </ul>
      </LegalSection>

      <LegalSection title="2. Directeur de la publication">
        <p>
          Le directeur de la publication est <Todo>à compléter : nom du représentant légal</Todo>,
          en sa qualité de représentant légal de la société éditrice.
        </p>
      </LegalSection>

      <LegalSection title="3. Hébergement">
        <p>Le site et ses services sont hébergés par les prestataires suivants :</p>
        <ul className="space-y-1.5 pl-4">
          <li>
            Interface web : Vercel Inc., société de droit américain,
            adresse <Todo>à compléter : adresse du siège</Todo>. Site : vercel.com
          </li>
          <li>
            Interface applicative (API) : Render Services, Inc., société de droit américain,
            adresse <Todo>à compléter : adresse du siège</Todo>. Site : render.com
          </li>
          <li>
            Base de données et stockage des fichiers : Supabase, Inc.,
            adresse <Todo>à compléter : adresse du siège</Todo>. Site : supabase.com
          </li>
        </ul>
        <p>
          Les conditions de traitement des données par ces prestataires, y compris les transferts
          éventuels hors de l'Union européenne, sont détaillées dans notre{' '}
          <a href="/legal/confidentialite" className="accent-text hover:underline">politique de confidentialité</a>.
        </p>
      </LegalSection>

      <LegalSection title="4. Propriété intellectuelle">
        <p>
          La structure du site, son identité visuelle, ses textes, ses illustrations, son logotype
          et l'ensemble de ses éléments constitutifs sont la propriété exclusive de l'éditeur et
          sont protégés par le droit d'auteur et le droit des marques.
        </p>
        <p>
          Toute reproduction, représentation, modification ou exploitation, totale ou partielle,
          sans autorisation écrite préalable de l'éditeur, est interdite.
        </p>
        <p>
          Les jeux de données mis en vente sur la plateforme demeurent la propriété de leurs
          vendeurs respectifs. Les conditions de licence applicables à chaque jeu de données sont
          précisées sur sa fiche produit et dans nos{' '}
          <a href="/legal/cgu" className="accent-text hover:underline">conditions générales</a>.
        </p>
      </LegalSection>

      <LegalSection title="5. Données personnelles">
        <p>
          Le traitement des données à caractère personnel effectué dans le cadre du site est décrit
          en détail dans notre{' '}
          <a href="/legal/confidentialite" className="accent-text hover:underline">politique de confidentialité</a>,
          qui précise notamment les finalités poursuivies, les bases légales, les durées de
          conservation et les modalités d'exercice de vos droits.
        </p>
      </LegalSection>

      <LegalSection title="6. Cookies">
        <p>
          Le site utilise uniquement les cookies et technologies de stockage local strictement
          nécessaires à son fonctionnement, notamment au maintien de votre session lorsque vous
          êtes connecté. Ces cookies ne requièrent pas votre consentement préalable.
        </p>
        <p>
          Si des cookies de mesure d'audience ou de marketing devaient être ajoutés, une bannière
          de consentement conforme aux recommandations de la CNIL serait mise en place au préalable.
        </p>
      </LegalSection>

      <LegalSection title="7. Médiation de la consommation">
        <p>
          Conformément à l'article L. 612-1 du code de la consommation, tout consommateur a le droit
          de recourir gratuitement à un médiateur de la consommation en vue de la résolution amiable
          d'un litige qui l'oppose à un professionnel.
        </p>
        <p>Médiateur désigné : <Todo>à compléter : nom et coordonnées du médiateur</Todo></p>
      </LegalSection>
    </LegalShell>
  )
}
