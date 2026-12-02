import type { Metadata } from 'next'
import LegalShell, { LegalSection, Todo } from '@/components/layout/LegalShell'

export const metadata: Metadata = {
  title: 'Politique de confidentialité | datrust',
  description: "Quelles données datrust collecte, pourquoi, combien de temps, avec qui elles sont partagées et comment exercer vos droits RGPD.",
}

export default function ConfidentialitePage() {
  return (
    <LegalShell
      title="Politique de confidentialité"
      intro="Cette politique décrit comment datrust collecte et traite vos données à caractère personnel, conformément au règlement (UE) 2016/679 (RGPD) et à la loi Informatique et Libertés."
      updated="3 août 2026"
    >
      <LegalSection title="1. Responsable du traitement">
        <p>
          Le responsable du traitement est <Todo>à compléter : raison sociale</Todo>,
          dont le siège social est situé <Todo>à compléter : adresse</Todo>.
        </p>
        <p>
          Pour toute question relative à vos données, vous pouvez nous écrire à{' '}
          <a href="mailto:rona.nasro@datrust.fr" className="accent-text hover:underline">rona.nasro@datrust.fr</a>.
        </p>
      </LegalSection>

      <LegalSection title="2. Données que nous collectons">
        <p><strong className="text-white">Lors de la création d'un compte :</strong> votre adresse électronique,
        votre nom complet, le type de compte choisi (acheteur, vendeur ou les deux) et, le cas échéant,
        le nom de votre organisation. Votre mot de passe n'est jamais stocké en clair : seule une
        empreinte cryptographique est conservée.</p>

        <p><strong className="text-white">Lors de l'utilisation du rapport qualité gratuit :</strong> votre adresse
        électronique, ainsi que les métadonnées techniques extraites du fichier analysé (nombre de
        lignes, nombre de colonnes, noms et types de colonnes, taux de valeurs manquantes, indicateurs
        de présence de données personnelles).</p>

        <p className="p-3 rounded-xl" style={{ background: 'rgba(123,199,158,0.10)', border: '1px solid rgba(123,199,158,0.25)' }}>
          <strong className="text-white">Le fichier que vous soumettez au rapport gratuit n'est pas conservé.</strong>{' '}
          Il est analysé en mémoire puis immédiatement détruit. Seuls le résultat de l'analyse et les
          métadonnées décrites ci dessus sont enregistrés.
        </p>

        <p><strong className="text-white">Lors d'un achat :</strong> l'historique de vos transactions
        (jeu de données concerné, montant, date, statut). Les données de paiement (numéro de carte,
        cryptogramme) sont saisies directement auprès de notre prestataire Stripe et ne transitent
        jamais par nos serveurs.</p>

        <p><strong className="text-white">Lors de la mise en vente d'un jeu de données :</strong> le fichier
        déposé, ses métadonnées, le rapport de vérification produit automatiquement, ainsi que les
        informations nécessaires au versement de vos gains, collectées par Stripe Connect.</p>

        <p><strong className="text-white">Automatiquement :</strong> des journaux techniques (adresse IP,
        horodatage, pages consultées) nécessaires à la sécurité du service et à la prévention des abus,
        notamment pour appliquer les quotas du rapport gratuit.</p>
      </LegalSection>

      <LegalSection title="3. Finalités et bases légales">
        <div className="overflow-x-auto rounded-xl" style={{ border: '1px solid var(--border)' }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: 'var(--bg-secondary)' }}>
                <th className="px-4 py-2.5 text-left font-dm font-semibold text-xs" style={{ color: 'var(--text-muted)' }}>Finalité</th>
                <th className="px-4 py-2.5 text-left font-dm font-semibold text-xs" style={{ color: 'var(--text-muted)' }}>Base légale</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Création et gestion de votre compte', 'Exécution du contrat'],
                ['Traitement des achats, escrow et versements', 'Exécution du contrat'],
                ['Vérification et notation des jeux de données', 'Exécution du contrat'],
                ['Envoi des courriels de service (confirmation, réinitialisation, livraison)', 'Exécution du contrat'],
                ['Production du rapport qualité gratuit', 'Consentement'],
                ['Alertes par catégorie et communications marketing', 'Consentement'],
                ['Sécurité, prévention de la fraude et des abus', 'Intérêt légitime'],
                ['Obligations comptables et fiscales', 'Obligation légale'],
              ].map(([f, b]) => (
                <tr key={f} style={{ borderTop: '1px solid var(--border)' }}>
                  <td className="px-4 py-2.5 font-dm" style={{ color: 'var(--text-secondary)' }}>{f}</td>
                  <td className="px-4 py-2.5 font-dm" style={{ color: 'var(--text-secondary)' }}>{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LegalSection>

      <LegalSection title="4. Destinataires et sous traitants">
        <p>
          Vos données ne sont ni vendues, ni louées, ni cédées à des tiers à des fins publicitaires.
          Elles sont partagées uniquement avec les prestataires strictement nécessaires au
          fonctionnement du service, agissant en qualité de sous traitants :
        </p>
        <ul className="space-y-1.5 pl-4">
          <li><strong className="text-white">Stripe</strong> : traitement des paiements et versements aux vendeurs.</li>
          <li><strong className="text-white">Brevo</strong> : envoi des courriels transactionnels et des communications auxquelles vous avez consenti.</li>
          <li><strong className="text-white">Supabase</strong> : hébergement de la base de données et stockage des fichiers.</li>
          <li><strong className="text-white">Render</strong> : hébergement de l'interface applicative.</li>
          <li><strong className="text-white">Vercel</strong> : hébergement de l'interface web.</li>
          <li><strong className="text-white">Groq</strong> : traitement des requêtes de l'assistant conversationnel, lorsque vous l'utilisez. Les questions posées à propos d'un jeu de données sont également transmises à son vendeur, sans aucune information permettant de vous identifier, afin qu'il puisse compléter sa fiche.</li>
        </ul>
        <p>
          Certains de ces prestataires étant établis hors de l'Union européenne, les transferts sont
          encadrés par les clauses contractuelles types de la Commission européenne ou par tout autre
          mécanisme de garantie prévu au chapitre V du RGPD.
        </p>
      </LegalSection>

      <LegalSection title="5. Durées de conservation">
        <ul className="space-y-1.5 pl-4">
          <li>Données de compte : pendant toute la durée de vie du compte, puis douze mois après sa suppression.</li>
          <li>Historique des transactions et pièces comptables : dix ans, conformément aux obligations légales.</li>
          <li>Fichier soumis au rapport gratuit : aucune conservation, destruction immédiate après analyse.</li>
          <li>Résultat du rapport gratuit et adresse électronique associée : <Todo>à confirmer : 24 mois recommandés</Todo></li>
          <li>Journaux techniques : douze mois.</li>
          <li>Contacts marketing : jusqu'au retrait de votre consentement, puis trois ans maximum.</li>
        </ul>
      </LegalSection>

      <LegalSection title="6. Vos droits">
        <p>
          Conformément aux articles 15 à 22 du RGPD, vous disposez des droits d'accès, de
          rectification, d'effacement, de limitation du traitement, d'opposition et de portabilité de
          vos données, ainsi que du droit de définir des directives relatives à leur sort après votre décès.
        </p>
        <p>
          Vous pouvez supprimer votre compte à tout moment depuis votre profil. Pour exercer vos
          autres droits, écrivez à{' '}
          <a href="mailto:rona.nasro@datrust.fr" className="accent-text hover:underline">rona.nasro@datrust.fr</a>.
          Nous répondons dans un délai d'un mois à compter de la réception de votre demande.
        </p>
        <p>
          Si vous estimez que vos droits ne sont pas respectés, vous pouvez introduire une réclamation
          auprès de la Commission nationale de l'informatique et des libertés (CNIL),
          3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07, ou sur cnil.fr.
        </p>
      </LegalSection>

      <LegalSection title="7. Sécurité">
        <p>
          Les mots de passe sont stockés sous forme d'empreintes cryptographiques. Les échanges entre
          votre navigateur et nos serveurs sont chiffrés en transit. L'accès aux fichiers achetés
          s'effectue au moyen de liens signés à durée limitée, régénérés à chaque téléchargement.
        </p>
        <p>
          Chaque jeu de données déposé sur la plateforme fait l'objet d'une analyse automatique
          destinée à détecter la présence de données à caractère personnel avant toute mise en ligne.
          Tout fichier dans lequel des données à caractère personnel sont détectées est refusé et ne
          peut pas être commercialisé.
        </p>
      </LegalSection>

      <LegalSection title="8. Modifications">
        <p>
          Cette politique peut être mise à jour pour refléter une évolution du service ou de la
          réglementation. La date de dernière mise à jour figure en tête de page. En cas de
          modification substantielle, les utilisateurs disposant d'un compte en sont informés par courriel.
        </p>
      </LegalSection>
    </LegalShell>
  )
}
