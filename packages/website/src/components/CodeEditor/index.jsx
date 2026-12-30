import {
  javascript,
  javascriptLanguage,
  scopeCompletionSource,
} from '@codemirror/lang-javascript';
import { EditorState } from '@codemirror/state';
import { EditorView, basicSetup } from 'codemirror';
import { useEffect, useRef } from 'react';
import { espresso } from 'thememirror';
import { debounce } from '../../utils/debounce';
import { createScope, runCode } from './runCode';

export const CodeEditor = ({
  code,
  children,
  canvasId,
  autoRun = true,
  runOnChange = true,
  canvasDown = false,
}) => {
  const divRef = useRef();
  const runRef = useRef();

  useEffect(() => {
    const scope = createScope(document.getElementById(canvasId));
    let canvas;
    const run = debounce(() => {
      canvas?.dispose?.();
      canvas = undefined;
      try {
        canvas = runCode(editor.state.doc.toString(), scope);
      } catch (error) {
        console.error(error);
      }
    }, 500);

    const editor = new EditorView({
      state: EditorState.create({
        doc: code,
        extensions: [
          javascript(),
          basicSetup,
          javascriptLanguage.data.of({
            autocomplete: scopeCompletionSource(
              Object.assign(Object.create(globalThis), scope),
            ),
          }),
          EditorView.updateListener.of(({ docChanged }) => {
            if (docChanged && runOnChange) run();
          }),
          espresso,
        ],
      }),
      parent: divRef.current,
    });
    runRef.current = run;
    if (autoRun) run();
    return () => {
      run.cancel();
      canvas?.dispose?.();
      editor.destroy();
    };
  }, [autoRun, canvasId, code, runOnChange]);

  return (
    <div className="not-content">
      {canvasDown || children}
      <div ref={divRef} style={{ marginTop: '1rem' }} />
      <button onClick={() => runRef.current()}>Run me</button>
      {canvasDown && children}
    </div>
  );
};
