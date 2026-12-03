import { BooleanEditor } from "@/Views/Components/Editor/BooleanEditor";
import { ColorEditor } from "@/Views/Components/Editor/ColorEditor";
import { EnumEditor } from "@/Views/Components/Editor/EnumEditor";
import { NumberEditor } from "@/Views/Components/Editor/NumberEditor";
import { TextEditor } from "@/Views/Components/Editor/TextEditor";
import type { ParameterEditorProps } from "@/Views/Models/Editor/SemanticParameters/Interfaces/ParameterEditorProps";

export function ParameterEditor(options: ParameterEditorProps)
{
  const { model } = options;

  switch (model.parameter.kind) {
    case "color":
      return <ColorEditor {...options} />;
    case "opacity":
    case "number":
      return <NumberEditor {...options} />;
    case "boolean":
      return <BooleanEditor {...options} />;
    case "enum":
      return <EnumEditor {...options} />;
    case "text":
      return <TextEditor {...options} />;
  }
}
