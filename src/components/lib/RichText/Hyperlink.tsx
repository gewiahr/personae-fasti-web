import { Link } from "react-router-dom";
import { entityToMetaData, getEntityMetaData, type EntityType } from "@/types/entities";

type HyperlinkProps = {
  ext: string,
  type: EntityType,
  mentionText: string
}

const Hyperlink: React.FC<HyperlinkProps> = ({ ext, type, mentionText }) => {
  const typeColor = getEntityMetaData(type)?.MentionColor.TextClass ?? "";

  return (
    <Link
      key={`hyperlink-${type}-${ext}`}
      to={`/${entityToMetaData[type].metaData}/${encodeURIComponent(ext)}`}
      className={`${typeColor} text-sans mention-link hover:underline`}
    >
      {mentionText}
    </Link>
  )
}

export default Hyperlink
