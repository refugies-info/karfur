import { Button } from "@codegouvfr/react-dsfr/Button";
import { useTranslation } from "next-i18next";
import type { ComponentType } from "react";
import SEO from "~/components/Seo";

export const ServiceUnavailable = () => {
  const { t } = useTranslation();

  return (
    <>
      <SEO title={t("503.title", "Service momentanément indisponible")} />
      <div className="fr-container flex flex-col items-center py-10 md:py-20">
        <h1 className="text-center">{t("503.title", "Service momentanément indisponible")}</h1>
        <p className="text-center">
          {t("503.text", "Le site est en surcharge, revenez dans quelques minutes.")}
        </p>
        <Button
          className="mx-auto"
          linkProps={{ href: "/" }}
          iconId="ri-home-4-line"
          iconPosition="right"
        >
          {t("404.cta", "Retour à la page d’accueil")}
        </Button>
      </div>
    </>
  );
};

export const withServiceUnavailable =
  <P extends object>(Page: ComponentType<P>) =>
  ({ serviceUnavailable, ...props }: P & { serviceUnavailable?: boolean }) =>
    serviceUnavailable ? <ServiceUnavailable /> : <Page {...(props as P)} />;
