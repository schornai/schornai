import { getStartPageSettings } from "../../../_models/getStartPageSettings";
import { StartPageEditor } from "../../_components/StartPageEditor";

export default async function Page() {
  const settings = await getStartPageSettings();
  return <StartPageEditor {...settings} scope="personal" />;
}
