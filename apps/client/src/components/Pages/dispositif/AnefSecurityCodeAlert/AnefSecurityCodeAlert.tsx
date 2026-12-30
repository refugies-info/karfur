import Alert from "@codegouvfr/react-dsfr/Alert";
import Link from "next/link";
import { useTranslation } from "next-i18next";
import { getPath } from "routes";
import { useLocale } from "~/hooks";

export const ANEF_SECURITY_CODE_DEMARCHE_IDS = [
  "63401d8783f485a025e88388", // Créer un compte personnel sur le site de l'ANEF
  "5eb91481c2622f004e5fa686", // Avoir une carte de séjour
  "5dc2da982e9859001680b8a2", // Renouveler une carte de séjour
  "5dc2e40c2e9859001680b916", // Demander un titre de voyage
  "63972dcb98b670cc4bae76e6", // Demander un DCEM
  "5e189ed30742580052a332b6", // Demander la nationalité française
  "6392ff59bcd2075a379203a9", // Déclarer un changement de situation sur le site de l'ANEF
];

// Absolute production URL: this procedure only exists in the production database, not on staging.
const PRODUCTION_SITE_URL = "https://refugies.info";
export const ANEF_SECURITY_CODE_DEMARCHE_ID = "6b0803fd9d2fd570aec39db4";

export const AnefSecurityCodeAlert = () => {
  const { t } = useTranslation();
  const locale = useLocale();

  return (
    <Alert
      severity="info"
      title={t("Dispositif.anefSecurityCodeAlert.title")}
      className="mb-6 bg-white"
      description={
        <>
          {t("Dispositif.anefSecurityCodeAlert.description")}
          <br />
          <br />
          {t("Dispositif.anefSecurityCodeAlert.moreInfo")}
          <br />
          <Link
            href={`${PRODUCTION_SITE_URL}/${locale}${getPath("/demarche/[id]", locale).replace("[id]", ANEF_SECURITY_CODE_DEMARCHE_ID)}`}
            target="_blank"
            rel="noopener"
            className="fr-link"
          >
            {t("Dispositif.anefSecurityCodeAlert.linkLabel")}
          </Link>
        </>
      }
    />
  );
};
