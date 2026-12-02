import type { Metadata } from 'next'
import LegalShell, { LegalSection, Todo } from '@/components/layout/LegalShell'

export const metadata: Metadata = {
  title: 'Conditions générales | datrust',
  description: "Conditions générales d'utilisation et de vente de datrust : rôle de la plateforme, obligations des vendeurs et des acheteurs, escrow, licences, litiges et remboursements.",
}

export default function CguPage() {
  return (
    <LegalShell
      title="Conditions générales"
      intro="Conditions générales d'utilisation et de vente applicables à la place de marché datrust. Elles régissent les relations entre la plateforme, les vendeurs et les acheteurs de jeux de données."
      updated="3 août 2026"
    >
      <LegalSection title="1. Objet">
        <p>
          Les présentes conditions définissent les modalités d'accès et d'utilisation de la plateforme
          datrust, qui met en relation des vendeurs de jeux de données et des acheteurs, et encadre les
          transactions conclues entre eux.
        </p>
        <p>
          Toute création de compte vaut acceptation sans réserve des présentes conditions.
        </p>
      </LegalSection>

      <LegalSection title="2. Définitions">
        <ul className="space-y-1.5 pl-4">
          <li><strong className="text-white">Plateforme</strong> : le site datrust.fr et les services associés.</li>
          <li><strong className="text-white">Vendeur</strong> : utilisateur qui met un jeu de données à disposition, à titre gratuit ou onéreux.</li>
          <li><strong className="text-white">Acheteur</strong> : utilisateur qui acquiert un droit d'usage sur un jeu de données.</li>
          <li><strong className="text-white">Jeu de données</strong> : le fichier mis en vente, ses métadonnées et sa documentation.</li>
          <li><strong className="text-white">Score qualité</strong> : la note de 0 à 100 attribuée automatiquement par la plateforme.</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Rôle de la plateforme">
        <p>
          datrust agit en qualité d'intermédiaire technique. La plateforme n'est pas propriétaire des
          jeux de données mis en vente et n'est pas partie au contrat de cession conclu entre le vendeur
          et l'acheteur.
        </p>
        <p>
          La plateforme procède, avant toute mise en ligne, à une vérification automatique de chaque jeu
          de données portant sur cinq dimensions : complétude, cohérence, qualité du schéma, volumétrie
          et conformité au RGPD. Cette vérification est un contrôle automatisé de forme. Elle ne
          constitue ni un audit juridique, ni une garantie de l'exactitude du contenu, ni une validation
          de la provenance déclarée par le vendeur.
        </p>
        <p className="p-3 rounded-xl" style={{ background: 'rgba(123,199,158,0.10)', border: '1px solid rgba(123,199,158,0.25)' }}>
          <strong className="text-white">Aucune donnée à caractère personnel n'est commercialisée sur la
          plateforme.</strong> Lorsque l'analyse automatique détecte des données à caractère personnel
          dans un fichier, celui ci est refusé et ne peut pas être mis en ligne. Une déclaration
          contraire du vendeur ne permet pas de passer outre ce refus. datrust n'exerce pas d'activité
          de courtage en données personnelles.
        </p>
      </LegalSection>

      <LegalSection title="4. Obligations du vendeur">
        <p>Le vendeur garantit, pour chaque jeu de données qu'il met en ligne :</p>
        <ul className="space-y-1.5 pl-4">
          <li>qu'il détient l'ensemble des droits nécessaires à sa cession, ou qu'il dispose d'une autorisation valable du titulaire de ces droits ;</li>
          <li>que sa collecte et sa cession sont licites, et notamment conformes au RGPD lorsque des données à caractère personnel sont concernées ;</li>
          <li>que les informations déclarées, en particulier la provenance, la licence applicable et l'absence éventuelle de données personnelles, sont exactes ;</li>
          <li>qu'il ne porte atteinte à aucun droit de propriété intellectuelle, secret des affaires ou obligation de confidentialité.</li>
        </ul>
        <p>
          Le vendeur demeure seul responsable du contenu qu'il met en ligne. Il garantit la plateforme
          contre toute réclamation de tiers résultant d'un manquement à ces engagements.
        </p>
      </LegalSection>

      <LegalSection title="5. Obligations de l'acheteur">
        <p>
          L'acheteur s'engage à utiliser le jeu de données dans les limites de la licence attachée à
          celui ci, telle qu'indiquée sur sa fiche produit. Il lui appartient de vérifier que l'usage
          envisagé, notamment l'entraînement de modèles, est couvert par cette licence.
        </p>
        <p>
          La redistribution, la revente et la mise à disposition publique d'un jeu de données acquis sur
          la plateforme sont interdites, sauf mention contraire explicite de la licence.
        </p>
      </LegalSection>

      <LegalSection title="6. Prix, paiement et séquestre">
        <p>
          Les prix sont indiqués en euros. Le paiement s'effectue par carte bancaire via notre
          prestataire Stripe.
        </p>
        <p>
          Les fonds sont placés sous séquestre au moment de l'achat. Ils ne sont libérés au profit du
          vendeur qu'après la livraison effective du jeu de données et l'expiration du délai de
          contestation prévu à l'article 8.
        </p>
        <p>
          La plateforme prélève une commission de 10 % sur chaque vente. Le vendeur perçoit donc 90 % du
          prix affiché. La mise en ligne d'un jeu de données est gratuite et sans abonnement.
        </p>
      </LegalSection>

      <LegalSection title="7. Licence et livraison">
        <p>
          Sauf stipulation contraire de la fiche produit, l'acheteur bénéficie d'un droit d'usage
          personnel, non exclusif, non transférable et sans limitation de durée sur le jeu de données acquis.
        </p>
        <p>
          La livraison s'effectue par mise à disposition d'un lien de téléchargement sécurisé dans
          l'espace personnel de l'acheteur. Ce lien est régénéré à chaque téléchargement et reste
          accessible sans limitation de durée. Une empreinte cryptographique du fichier est fournie afin
          de permettre le contrôle de son intégrité.
        </p>
      </LegalSection>

      <LegalSection title="8. Litiges, contestation et remboursement">
        <p>
          Un jeu de données peut être contesté lorsqu'il ne correspond pas à sa description, que ses
          métadonnées annoncées sont manifestement inexactes, qu'il est inexploitable, ou qu'il contient
          des données à caractère personnel non déclarées.
        </p>
        <ul className="space-y-1.5 pl-4">
          <li><strong className="text-white">Délai pour contester</strong> : <Todo>à confirmer : 14 jours recommandés</Todo> à compter de la livraison.</li>
          <li><strong className="text-white">Effet immédiat</strong> : les fonds concernés restent sous séquestre pendant toute la durée de l'examen.</li>
          <li><strong className="text-white">Instruction</strong> : la plateforme recueille les observations des deux parties et examine le rapport de vérification produit lors de la mise en ligne.</li>
          <li><strong className="text-white">Décision</strong> : rendue par l'équipe datrust sous <Todo>à confirmer : 10 jours ouvrés recommandés</Todo>, et motivée.</li>
          <li><strong className="text-white">Issue</strong> : si la contestation est fondée, l'acheteur est remboursé intégralement sur son moyen de paiement d'origine, et non sous forme d'avoir. À défaut, les fonds sont libérés au profit du vendeur et l'accès au téléchargement est maintenu.</li>
        </ul>
        <p>
          Les manquements répétés d'un vendeur peuvent entraîner le retrait de ses annonces et la
          fermeture de son compte.
        </p>
      </LegalSection>

      <LegalSection title="9. Responsabilité">
        <p>
          La plateforme fournit un service de vérification automatisée et de mise en relation. Elle ne
          garantit pas l'exactitude, l'exhaustivité ni l'adéquation d'un jeu de données à un usage
          particulier, cette appréciation incombant à l'acheteur.
        </p>
        <p>
          En cas de manquement d'un vendeur à ses garanties, notamment sur la provenance ou la licéité
          des données, sa responsabilité est engagée à l'égard de l'acheteur. La plateforme apporte son
          concours à l'acheteur, met à sa disposition les éléments de vérification en sa possession et
          procède au remboursement dans les conditions de l'article 8.
        </p>
        <p>
          La responsabilité de la plateforme, lorsqu'elle est engagée, est limitée au montant des sommes
          effectivement versées par l'acheteur au titre de la transaction concernée. Cette limitation ne
          s'applique pas en cas de faute lourde, de dol ou de dommage corporel.
        </p>
      </LegalSection>

      <LegalSection title="10. Droit de rétractation">
        <p>
          Les jeux de données constituent des contenus numériques fournis sur support immatériel.
          Conformément à l'article L. 221-28 du code de la consommation, le consommateur renonce
          expressément à son droit de rétractation dès lors que le téléchargement a commencé avec son
          accord préalable exprès.
        </p>
        <p>
          Cette renonciation est sans effet sur la procédure de contestation prévue à l'article 8, qui
          demeure ouverte.
        </p>
      </LegalSection>

      <LegalSection title="11. Résiliation">
        <p>
          Chaque utilisateur peut supprimer son compte à tout moment depuis son profil. Les licences
          d'usage régulièrement acquises avant la suppression demeurent valables. La plateforme peut
          suspendre ou fermer un compte en cas de manquement grave aux présentes conditions, après
          information de l'utilisateur sauf urgence.
        </p>
      </LegalSection>

      <LegalSection title="12. Droit applicable et juridiction">
        <p>
          Les présentes conditions sont soumises au droit français. En cas de litige, une solution
          amiable sera recherchée en priorité, le cas échéant par la voie de la médiation mentionnée
          dans nos <a href="/legal/mentions-legales" className="accent-text hover:underline">mentions légales</a>.
          À défaut d'accord, les tribunaux français sont compétents, sous réserve des règles protectrices
          applicables aux consommateurs.
        </p>
      </LegalSection>
    </LegalShell>
  )
}
