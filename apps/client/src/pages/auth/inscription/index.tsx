import { Button } from "@codegouvfr/react-dsfr/Button";
import { PasswordInput } from "@codegouvfr/react-dsfr/blocks/PasswordInput";
import { Checkbox } from "@codegouvfr/react-dsfr/Checkbox";
import Input from "@codegouvfr/react-dsfr/Input";
import { Tag } from "@codegouvfr/react-dsfr/Tag";
import type { RegisterRequest } from "@refugies-info/api-types";
import { logger } from "logger";
import { useRouter } from "next/router";
import { useTranslation } from "next-i18next";
import { type ReactElement, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { useAsyncFn } from "react-use";
import { Spinner } from "reactstrap";
import { getPath } from "routes";
import Layout from "~/components/Pages/auth/Layout";
import SEO from "~/components/Seo";
import ErrorMessage from "~/components/UI/ErrorMessage";
import PasswordCriteriaLabel from "~/components/User/PasswordCriteriaLabel";
import { SITE_NAME } from "~/constants/site";
import { useAuthRedirect, useRegisterFlow } from "~/hooks";
import { OVERLOADED_FALLBACK, SERVICE_OVERLOADED } from "~/hooks/useLogin";
import { cls } from "~/lib/classname";
import { defaultStaticProps } from "~/lib/getDefaultStaticProps";
import { getRegisterInfos } from "~/lib/loginRedirect";
import { getPasswordStrength } from "~/lib/validatePassword";
import styles from "~/scss/components/auth.module.scss";
import API from "~/utils/API";

const AuthLogin = () => {
  useAuthRedirect(true);
  const router = useRouter();
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const email = useMemo(() => router.query.email as string, [router.query]);
  const [error, setError] = useState("");
  const [subscribeNewsletter, setSubscribeNewsletter] = useState(false);
  const [password, setPassword] = useState("");
  const passwordStrength = useMemo(() => getPasswordStrength(password), [password]);
  const { start } = useRegisterFlow(null);

  const [{ loading }, submit] = useAsyncFn(
    async (e: any) => {
      e.preventDefault();
      setError("");
      if (!passwordStrength.isOk || !email) return;
      try {
        const firstName = e.target.name.value;
        const password = e.target.password.value;
        const registerRequest: RegisterRequest = {
          email,
          password,
          firstName,
          subscribeNewsletter,
        };
        const registerInfos = getRegisterInfos();
        if (registerInfos?.role) {
          registerRequest.role = registerInfos.role;
        }

        const { token } = await API.register(registerRequest);
        if (token) start(token, registerInfos?.role);
      } catch (e: any) {
        const errorCode = e.response?.data?.code;
        if (errorCode === SERVICE_OVERLOADED) {
          setError(t("503.overloaded", OVERLOADED_FALLBACK));
        } else if (errorCode === "PASSWORD_TOO_WEAK") {
          setError("Votre mot de passe est trop faible.");
        } else {
          logger.error(e);
          setError("Erreur lors de l'inscription, veuillez réessayer.");
        }
      }
    },
    [router, passwordStrength, email, dispatch, start, t],
  );

  if (!email) return null;

  return (
    <div className={cls(styles.container, styles.half)}>
      <SEO title={t("Register.title", "Créez votre compte")} />
      <Button
        priority="tertiary"
        size="small"
        iconId="fr-icon-arrow-left-line"
        onClick={() => router.back()}
      >
        Retour
      </Button>

      {loading && (
        <div className={styles.mini_loader}>
          <div className={styles.message}>
            <p>Création de compte...</p>
            <Spinner className={styles.spinner} />
          </div>
        </div>
      )}

      <div className={styles.title}>
        <h1>{t("Register.title", "Créez votre compte")}</h1>
        <Tag
          className={styles.tag}
          dismissible
          nativeButtonProps={{
            onClick: () => router.push(getPath("/auth", "fr")),
            "aria-label": `${email} Changer mon adresse email`,
          }}
        >
          {email}
        </Tag>
      </div>

      <form onSubmit={submit}>
        <Input
          label="Votre prénom (optionnel)"
          nativeInputProps={{
            autoFocus: true,
            name: "name",
            autoComplete: "given-name",
          }}
        />
        <PasswordInput
          label="Mot de passe"
          messages={passwordStrength.criterias.map((criteria) => ({
            // RGAA 10.2: the green tick / red cross alone carries the state, so repeat it in text.
            message: (
              <>
                <PasswordCriteriaLabel label={criteria.label} />
                {!!password && (
                  <span className="sr-only">
                    {criteria.isOk
                      ? t("Register.criteria_met", " (règle respectée)")
                      : t("Register.criteria_not_met", " (règle non respectée)")}
                  </span>
                )}
              </>
            ),
            severity: !password ? "info" : criteria.isOk ? "valid" : "error",
          }))}
          nativeInputProps={{
            name: "password",
            autoComplete: "new-password",
            value: password,
            onChange: (e: any) => setPassword(e.target.value),
          }}
          className="mb-0"
        />

        <Checkbox
          legend={t("Register.newsletter_legend", "Lettre d’information")}
          classes={{ legend: "sr-only" }}
          options={[
            {
              label: `Recevoir l’actualité mensuelle de ${SITE_NAME}`,
              nativeInputProps: {
                checked: subscribeNewsletter,
                onChange: () => setSubscribeNewsletter((o) => !o),
              },
            },
          ]}
          small
          className={cls(styles.mt, "mb-0")}
        />

        <ErrorMessage error={error} />

        <Button
          iconId="fr-icon-arrow-right-line"
          iconPosition="right"
          className={cls(styles.button, "mt-3")}
          nativeButtonProps={{ type: "submit" }}
          disabled={!passwordStrength.isOk || loading}
        >
          Créer mon compte
        </Button>
      </form>
    </div>
  );
};

export const getStaticProps = defaultStaticProps;
export default AuthLogin;

// override default layout and options
AuthLogin.getLayout = (page: ReactElement) => <Layout loginHelp>{page}</Layout>;
