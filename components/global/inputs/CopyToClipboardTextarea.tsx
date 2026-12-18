import classNames from "classnames";
import { PropsWithChildren, useRef } from "react";
import { FaClipboard } from "react-icons/fa";
import Button from "../Button";
import TextareaAutosize, {
  TextareaAutosizeProps,
} from "react-textarea-autosize";
import { useT } from "@/components/i18n/useLang";

interface Props
  extends PropsWithChildren,
    TextareaAutosizeProps,
    React.RefAttributes<HTMLTextAreaElement> {
  withScrollbar?: boolean;
}

export default function CopyToClipboardTextarea({
  children,
  withScrollbar,
  ...rest
}: Props) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const t = useT();

  const handleClick = () => {
    if (textarea.current) {
      // Select the text field
      textarea.current.select();

      // Copy the text inside the text field
      navigator.clipboard.writeText(textarea.current.value);
    }
  };

  return (
    <div className="relative">
      <TextareaAutosize
        className={classNames(
          "word-spacing-md w-full resize-none bg-grey-mid p-3 text-xs",
          withScrollbar && "overflow-y-auto overflow-x-hidden"
        )}
        readOnly
        ref={textarea}
        {...rest}
      />
      <Button
        variant="dark"
        icon={<FaClipboard className="inline-block" />}
        aria-label={t({ en: "Copy to clipboard", es: "Copiar al portapapeles", ca: "Copia al porta-retalls" })}
        title={t({ en: "Copy to clipboard", es: "Copiar al portapapeles", ca: "Copia al porta-retalls" })}
        className={classNames("absolute right-0 top-0 m-1", withScrollbar && "right-5")}
        onClick={handleClick}
      />
    </div>
  );
}
