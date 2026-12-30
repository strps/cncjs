import PropTypes from 'prop-types';
import React, { PureComponent } from 'react';
import ChannelModal from './ChannelModal';
import ChannelTable from './ChannelTable';

class Notifier extends PureComponent {
    static propTypes = {
      state: PropTypes.object,
      actions: PropTypes.object
    };

    componentDidMount() {
      const { actions } = this.props;
      actions.load();
    }

    render() {
      const { state, actions } = this.props;

      return (
        <div style={{ margin: -15 }}>
          {state.modal.name && (
            <ChannelModal state={state} actions={actions} />
          )}
          <ChannelTable state={state} actions={actions} />
        </div>
      );
    }
}

export default Notifier;
