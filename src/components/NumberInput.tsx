import { useEffect, useState, type InputHTMLAttributes } from "react";

/**
 * 数字输入框：默认带 0 的金额 / 数字字段不再显示那个 0，直接留空；
 * 聚焦即全选，直接输入就能覆盖旧值，不用再手动删前删后。
 */
export function NumberInput({ value, onChange, ...rest }: { value: number | string; onChange: (value: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  // 默认值是 0 时不显示那个 0，留空即可直接输入。
  const display = (input: number | string) => input === "" || Number(input) === 0 ? "" : String(input);
  const [text, setText] = useState(display(value));
  // 用户自己动过这个框之后，就按用户输入的原样显示（包括 0），不再替他抹掉。
  const [touched, setTouched] = useState(false);
  // 外部值与当前文本不一致时才回写，避免打字到一半（"199."）被抹成 "199"。
  useEffect(() => {
    const normalize = (input: number | string) => input === "" ? "" : String(Number(input));
    if (normalize(text) !== normalize(value)) { setText(display(value)); setTouched(false); }
  }, [value]);
  // 连占位的 0 也不写：空框就是空框，用户看到的就是一个待填的数字框。
  return <input {...rest} type="number" value={touched ? text : display(value)} placeholder={rest.placeholder} onFocus={(event) => { event.currentTarget.select(); }} onChange={(event) => { const raw = event.target.value; setTouched(true); setText(raw); onChange(raw); }}/>;
}
