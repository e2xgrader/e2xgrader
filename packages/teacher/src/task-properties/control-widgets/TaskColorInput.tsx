import React, { useRef, useState } from 'react';
import { TaskColorService } from '../../TaskColorService';
import { LabIcon } from '@jupyterlab/ui-components';

export default function TaskColorInput({
  initialColor,
  onChange,
  onError,
  onTouched,
  className
}: {
  initialColor: string;
  onChange: (val: string) => any;
  onError: (errors: string[]) => any;
  onTouched?: () => any;
  className?: string;
}): React.JSX.Element {
  const [color, setColor] = useState(initialColor);
  const [errors, setErrors] = useState<string[]>([]);
  const [isValidated, setIsValidated] = useState(false);
  const [isTouched, setIsTouched] = useState(false);
  const taskColorService: TaskColorService = TaskColorService.getInstance();
  const colorInputRef = useRef<HTMLInputElement>(null);

  function updateColor(newColor: string): void {
    setIsTouched(true);
    if (onTouched) {
      onTouched();
    }
    setColor(newColor);
    const newErrors: string[] = handleValidation(newColor);
    setErrors(newErrors);
    onError(newErrors);
    if (newErrors.length < 1) {
      onChange(newColor);
    }
  }

  function handleValidation(newColor: string): string[] {
    const newErrors = [];
    if (newColor.trim().length === 0) {
      newErrors.push('required');
    }
    if (!TaskColorService.isHexColor(newColor)) {
      newErrors.push('format');
    }
    return newErrors;
  }

  function handlePickClick() {
    if (colorInputRef.current) {
      if (typeof colorInputRef.current.showPicker === 'function') {
        colorInputRef.current.showPicker();
      } else {
        colorInputRef.current.click();
      }
    }
  }

  function pickRandomColor() {
    updateColor(taskColorService.getNextColor());
  }

  function getInputClassNames(): string {
    const classNames: string[] = [];
    if (isTouched && !isValid()) {
      classNames.push('invalid');
    }
    if (!TaskColorService.isLightContrast(color)) {
      classNames.push('text-light');
    }
    return classNames.join(' ');
  }

  function isValid(): boolean {
    return errors.length === 0;
  }

  if (!isValidated) {
    setIsValidated(true);
    handleValidation(color);
  }

  return (
    <div className={className + ' input-group'}>
      <input
        type={'text'}
        value={color}
        onChange={e => updateColor(e.target.value)}
        className={getInputClassNames()}
        style={{ backgroundColor: isValid() ? color : undefined }}
      />
      <input
        type={'color'}
        hidden={true}
        value={color}
        onChange={e => updateColor(e.target.value)}
        ref={colorInputRef}
      />
      <button className={'jp-mod-styled'} onClick={() => handlePickClick()}>
        <LabIcon.resolveReact icon={'e2xgrader-teacher:dropper'} />
      </button>
      <button className={'jp-mod-styled'} onClick={() => pickRandomColor()}>
        <LabIcon.resolveReact icon={'ui-components:refresh'} />
      </button>
    </div>
  );
}
