import Button from "@codegouvfr/react-dsfr/Button";
import { RoleName } from "@refugies-info/api-types";
import { useRouter } from "next/router";
import { getPath } from "routes";
import DesktopRegisterImg from "~/assets/staticPages/publier/desktop-register.svg";
import { Title2 } from "~/components/Pages/staticPages/common/Title2";
import Image from "~/components/UI/Image";
import { useAuth } from "~/hooks";
import { setLoginRedirect, setRegisterInfos } from "~/lib/loginRedirect";
import { Event } from "~/lib/tracking";

interface Props {
  subtitleForm: string;
  subtitleLoggedIn: string;
  btnLoggedIn: string;
  onClickLoggedIn?: () => void;
  /** When the action is a plain navigation it must be a link, not a button (RGAA 7.1). */
  hrefLoggedIn?: string;
  subtitleMobile: string;
  associatedRole: RoleName.TRAD | RoleName.CONTRIB;
}

const Register = (props: Props) => {
  const router = useRouter();
  const { isAuth } = useAuth();

  const onRegister = () => {
    setLoginRedirect("#register");
    setRegisterInfos({ role: props.associatedRole });
    Event(
      "AUTH",
      "start",
      props.associatedRole === RoleName.TRAD ? "translate_page" : "publish_page",
    );
    router.push(getPath("/auth", "fr"));
  };

  return (
    <div className="mx-auto max-w-[480px] text-center">
      <Image src={DesktopRegisterImg} alt="" width={175} height={160} className="mx-auto mb-10" />
      <Title2 smallMb>C’est parti !</Title2>
      {/* Writing and translating tools only work on a computer: no call to action on smaller screens. */}
      <p className="text-chapo mb-0 lg:hidden">{props.subtitleMobile}</p>
      <div className="max-lg:hidden">
        <p className="text-chapo mb-6">{isAuth ? props.subtitleLoggedIn : props.subtitleForm}</p>
        {isAuth ? (
          <Button
            {...(props.hrefLoggedIn
              ? { linkProps: { href: props.hrefLoggedIn } }
              : { onClick: props.onClickLoggedIn })}
            iconId="fr-icon-add-circle-line"
            iconPosition="right"
          >
            {props.btnLoggedIn}
          </Button>
        ) : (
          <Button
            onClick={onRegister}
            iconId="fr-icon-account-pin-circle-line"
            iconPosition="right"
          >
            Me connecter ou m'inscrire
          </Button>
        )}
      </div>
    </div>
  );
};

export default Register;
