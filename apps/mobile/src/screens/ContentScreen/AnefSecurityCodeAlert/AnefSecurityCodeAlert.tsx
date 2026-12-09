import { useNavigation } from "@react-navigation/native";
import { View } from "react-native";
import { useTheme } from "styled-components/native";
import { Icon } from "~/components/iconography";
import { Columns, Rows, RowsSpacing } from "~/components/layout";
import { Link } from "~/components/Profil/Typography";
import { TextDSFR_Chapo_Bold, TextDSFR_S } from "~/components/StyledText";
import { useTranslationWithRTL } from "~/hooks";

// Temporary (RI-1735): remove this folder and its use in ContentScreen once the ANEF campaign is over.
export const ANEF_SECURITY_CODE_DEMARCHE_IDS = [
  "63401d8783f485a025e88388", // Créer un compte personnel sur le site de l'ANEF
  "5eb91481c2622f004e5fa686", // Avoir une carte de séjour
  "5dc2da982e9859001680b8a2", // Renouveler une carte de séjour
  "5dc2e40c2e9859001680b916", // Demander un titre de voyage
  "63972dcb98b670cc4bae76e6", // Demander un DCEM
  "5e189ed30742580052a332b6", // Demander la nationalité française
  "6392ff59bcd2075a379203a9", // Déclarer un changement de situation sur le site de l'ANEF
];

const ANEF_SECURITY_CODE_DEMARCHE_ID = "6b0803fd9d2fd570aec39db4";

export const AnefSecurityCodeAlert = () => {
  const theme = useTheme();
  const { t } = useTranslationWithRTL();
  const navigation = useNavigation();

  const openSecurityCodeDemarche = () =>
    //@ts-expect-error navigation.navigate is not typed for nested navigators
    navigation.navigate("Explorer", {
      screen: "ContentScreen",
      params: { contentId: ANEF_SECURITY_CODE_DEMARCHE_ID },
    });

  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: theme.colors.dsfr_info,
        marginBottom: theme.margin * 3,
      }}
    >
      <Columns layout="auto 1">
        <View
          style={{
            backgroundColor: theme.colors.dsfr_info,
            flexGrow: 1,
            paddingHorizontal: theme.margin,
            paddingTop: theme.margin * 2,
          }}
        >
          <Icon name="i" size={24} color={theme.colors.white} />
        </View>
        <View style={{ paddingVertical: theme.margin * 2, paddingRight: theme.margin * 2 }}>
          <Rows spacing={RowsSpacing.Text}>
            <TextDSFR_Chapo_Bold style={{ color: theme.colors.dsfr_dark }}>
              {t("content_screen.anef_security_code_alert_title")}
            </TextDSFR_Chapo_Bold>
            <TextDSFR_S style={{ color: theme.colors.dsfr_grey }}>
              {t("content_screen.anef_security_code_alert_description")}
            </TextDSFR_S>
            <TextDSFR_S style={{ color: theme.colors.dsfr_grey }}>
              {t("content_screen.anef_security_code_alert_more_info")}
            </TextDSFR_S>
            <Link
              accessibilityRole="link"
              onPress={openSecurityCodeDemarche}
              style={{
                color: theme.colors.dsfr_action,
                fontFamily: theme.fonts.families.marianneReg,
                fontSize: theme.fonts.sizes.s,
              }}
            >
              {t("content_screen.anef_security_code_alert_link_label")}
            </Link>
          </Rows>
        </View>
      </Columns>
    </View>
  );
};
