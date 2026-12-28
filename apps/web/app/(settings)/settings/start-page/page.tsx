import { notFound } from "next/navigation";
import { getStartPageSettings } from "../../../_models/getStartPageSettings";
import { getWorkspaceClaims } from "../../../_models/getWorkspaceClaims";
import { StartPageEditor } from "../../_components/StartPageEditor";

export default async function Page() {
  const { isAdmin } = await getWorkspaceClaims();
  if (!isAdmin) notFound();

  const settings = await getStartPageSettings();
  return <StartPageEditor {...settings} scope="system" />;
}
